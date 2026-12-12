migrate((app) => {
  const sessions = app.findCollectionByNameOrId("sessions")
  sessions.fields.add(new TextField({ name: "shareToken", max: 48 }))
  sessions.fields.add(new BoolField({ name: "shareEnabled" }))
  sessions.fields.add(new TextField({ name: "thumbnail", max: 65536, pattern: "^data:image/(webp|jpeg|png);base64,[a-zA-Z0-9+/=]+$" }))
  sessions.fields.add(new BoolField({ name: "pinned" }))
  sessions.fields.add(new JSONField({ name: "tags", maxSize: 2048 }))
  sessions.addIndex("idx_sessions_share", true, "shareToken", "shareToken != ''")
  const guard = " && @request.body.shareToken:isset = false && @request.body.shareEnabled:isset = false"
  sessions.createRule += guard
  sessions.updateRule += guard + " && @request.body.owner:changed = false"
  app.save(sessions)
  const usage = app.findCollectionByNameOrId("usage_events")
  usage.addIndex("idx_usage_owner_created", false, "owner, created", "")
  app.save(usage)
}, (app) => {
  const sessions = app.findCollectionByNameOrId("sessions")
  sessions.createRule = "@request.auth.id != '' && owner = @request.auth.id"
  sessions.updateRule = "owner = @request.auth.id"
  sessions.removeIndex("idx_sessions_share")
  for (const name of ["shareToken", "shareEnabled", "thumbnail", "pinned", "tags"]) sessions.fields.removeByName(name)
  app.save(sessions)
  const usage = app.findCollectionByNameOrId("usage_events")
  usage.removeIndex("idx_usage_owner_created")
  app.save(usage)
})
