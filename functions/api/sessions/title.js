import { envOf, generateSessionTitle } from '../../_lib/llm.js'

export async function onRequest(context) {
  return generateSessionTitle(context.request, envOf(context))
}
