import { Router } from '@dcl/http-server'
import { publishNotificationHandler } from './handlers/publish-notification-handler'
import { GlobalContext } from '../types'
import { bearerTokenMiddleware, errorHandler } from '@dcl/http-commons'
import { statusHandler } from './handlers/status-handler'

// We return the entire router because it will be easier to test than a whole server
export async function setupRouter(globalContext: GlobalContext): Promise<Router<GlobalContext>> {
  const router = new Router<GlobalContext>()
  router.use(errorHandler)

  router.get('/status', statusHandler)

  const secret = await globalContext.components.config.getString('NOTIFICATION_SERVICE_TOKEN')
  if (secret) {
    router.post('/notifications', bearerTokenMiddleware(secret), publishNotificationHandler)
  }
  return router
}
