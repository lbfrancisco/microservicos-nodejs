import { fastify } from 'fastify'
import { fastifyCors } from '@fastify/cors'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { 
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider
} from 'fastify-type-provider-zod'
import { channels } from './broker/channels/index.ts'
import { db } from './db/client.ts'
import { schema } from './db/schema/index.ts'
import { id } from 'zod/v4/locales'
import { dispatchOrderCreated } from './broker/messages/order-created.ts'

const app = fastify().withTypeProvider<ZodTypeProvider>()

app.setValidatorCompiler(validatorCompiler)
app.setSerializerCompiler(serializerCompiler)

app.register(fastifyCors, { origin: '*' })

app.get('/health', () => {
  return 'OK'
})

app.post('/orders', {
  schema: {
    body: z.object({
      amount: z.coerce.number().positive(),
    })
  }

}, async (request, reply) => {
  const { amount } = request.body

  console.log(`Received order for amount: ${amount}`)

  channels.orders.sendToQueue('orders', Buffer.from(
    JSON.stringify({ amount })
  ))

  const orderId = randomUUID()

  dispatchOrderCreated({
    orderId,
    amount,
    customer: {
      id: '8f3c2a7e-4d91-4b6a-9c2e-7b8d5f0a1c42'
    }
  })

  return reply.status(201).send()
})

app.listen({ host: '0.0.0.0', port: 3333 }).then(() => {
  console.log('[Orders] HTTP server running!')
})