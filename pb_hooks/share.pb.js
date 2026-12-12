routerAdd("POST", "/api/sessions/{id}/share", (e) => {
  const id = e.request.pathValue("id")
  const session = e.app.findFirstRecordByFilter("sessions", "id = {:id} && owner = {:owner}", { id, owner: e.auth.id })
  const enabled = e.requestInfo().body.enabled
  if (typeof enabled !== "boolean") throw new BadRequestError("请选择分享状态")
  const token = enabled ? $security.randomString(48) : ""
  session.set("shareEnabled", enabled)
  session.set("shareToken", token)
  e.app.save(session)
  e.response.header().set("Cache-Control", "no-store")
  return e.json(200, { token })
}, $apis.requireAuth("users"), $apis.skipSuccessActivityLog())

routerAdd("GET", "/api/share/{token}", (e) => {
  const token = e.request.pathValue("token")
  if (!/^[a-zA-Z0-9]{48}$/.test(token)) throw new NotFoundError()
  const record = e.app.findFirstRecordByFilter("sessions", "shareEnabled = true && shareToken = {:token}", { token })
  const view = {}
  for (const key of ["name", "mode", "messages", "report", "angleUnit", "updated"]) view[key] = record.get(key)
  e.response.header().set("Cache-Control", "no-store")
  return e.json(200, view)
}, $apis.skipSuccessActivityLog())
