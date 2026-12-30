import { blankCloud, generateCloudSessionTitle, readableError, saveCloudSession, sessionsChanged, type CloudSession } from './api'
import { thumbnail } from './board'
import { pb } from './pb'
import { readDraft, readPendingSession, writeDraft, writePendingCloud } from './session'
import { toast } from './Toast'
import type { CalculatorMode } from './types'

export function emptyCloudMap(): Record<CalculatorMode, CloudSession> {
  return {
    geometry: blankCloud('geometry'),
    '3d': blankCloud('3d'),
    probability: blankCloud('probability'),
    scientific: blankCloud('scientific'),
    graphing: blankCloud('graphing'),
    cas: blankCloud('cas'),
  }
}

export function persistCloudSlot(
  owner: string,
  target: CalculatorMode,
  slot: CloudSession,
  pending: boolean,
  draftId: string | undefined,
  savedUnnamed: boolean,
  onError: (text: string) => void,
) {
  if (!owner) return
  try {
    if (draftId) {
      writeDraft(owner, draftId, slot)
      if (!slot.id) return
    }
    writePendingCloud(owner, target, pending ? slot : null, slot.id)
    if (savedUnnamed && !draftId) writePendingCloud(owner, target, null)
  } catch {
    onError(pending ? '本机备份失败，请暂时不要关闭页面' : '本机副本更新失败，请核对后再关闭页面')
  }
}

export async function runAutoTitle(
  owner: string,
  target: CalculatorMode,
  sessionId: string,
  initialName: string,
  prompt: string,
  reply: string,
  ctx: {
    ownerId: () => string
    renamedSessions: Set<string>
    getSlot: () => CloudSession | undefined
    applyName: (name: string) => void
    persist: () => void
  },
) {
  const generated = await generateCloudSessionTitle(prompt, reply, target)
  if (!generated || generated === initialName || owner !== ctx.ownerId() || ctx.renamedSessions.has(sessionId)) return
  const currentSlot = ctx.getSlot()
  if (currentSlot?.id === sessionId && currentSlot.name !== initialName) return
  try {
    await pb.collection('sessions').update(sessionId, { name: generated })
    if (owner !== ctx.ownerId() || ctx.renamedSessions.has(sessionId)) return
    ctx.applyName(generated)
    const updated = ctx.getSlot()
    if (updated?.id === sessionId && updated.name === generated) ctx.persist()
    sessionsChanged()
  } catch { /* Keep fallback title. */ }
}

export async function renameWorkspaceSession(
  rawName: string,
  shownName: string,
  sessionId: string | null | undefined,
  renamedSessions: Set<string>,
  applyLocal: (name: string) => void,
  close: () => void,
) {
  const name = rawName.trim()
  if (!name || name === shownName) { close(); return }
  try {
    if (sessionId) {
      renamedSessions.add(sessionId)
      await pb.collection('sessions').update(sessionId, { name })
    }
    applyLocal(name)
    sessionsChanged()
    close()
    toast('已重命名为“' + name + '”')
  } catch (reason) {
    toast(readableError(reason, '重命名失败'))
  }
}

export async function syncCloudSlot(params: {
  target: CalculatorMode
  leaving: boolean
  owner: string
  slot: CloudSession
  revision: number
  generation: number
  draftId?: string
  isLoadedBoard: boolean
  isRunning: boolean
  revisions: Map<CalculatorMode, number>
  saving: Map<CalculatorMode, number>
  titledSessions: Set<string>
  ownerId: () => string
  cloudGeneration: () => number
  onSyncing: (value: boolean) => void
  onSaved: (saved: { id: string; name: string }, unchanged: boolean) => void
  onSyncError: (message: string) => void
  onScheduleAgain: () => void
  onSessionSaved?: (id: string) => void
  onAutoTitle: (sessionId: string, name: string, prompt: string, reply: string) => void
}) {
  const { target, leaving, owner, slot, revision, generation, draftId } = params
  if (!slot.id && !slot.messages.some((message) => message.role === 'user' && message.content.trim())) return
  if (params.saving.has(target) && (!leaving || params.saving.get(target) === revision || !slot.id)) return
  const unnamedNew = !slot.id && !slot.name.trim()
  params.saving.set(target, revision)
  params.onSyncing(true)
  try {
    const previewImg = params.isLoadedBoard && !leaving && slot.report ? await thumbnail() : undefined
    if (owner !== params.ownerId()) return
    const saved = await saveCloudSession(slot, slot.messages, slot.report, owner, previewImg)
    if (owner !== params.ownerId() || generation !== params.cloudGeneration()) {
      if (!slot.id && draftId) {
        const recovered = { ...(readDraft(owner, draftId) ?? slot), ...saved }
        writeDraft(owner, draftId, recovered)
        writePendingCloud(owner, target, recovered)
      }
      if (slot.id) {
        const pending = readPendingSession(owner, slot.id)
        if (pending && pending.angleUnit === slot.angleUnit && JSON.stringify([pending.input, pending.messages, pending.report]) === JSON.stringify([slot.input, slot.messages, slot.report])) {
          writePendingCloud(owner, target, null, slot.id)
        }
      }
      return
    }
    const unchanged = revision === (params.revisions.get(target) ?? 0)
    params.onSaved(saved, unchanged)
    if (!unchanged) params.onScheduleAgain()
    if (draftId && unchanged && !params.isRunning && !leaving) params.onSessionSaved?.(saved.id)
    if (unnamedNew && !leaving && !params.titledSessions.has(saved.id)) {
      const firstUser = slot.messages.find((item) => item.role === 'user' && item.content.trim())
      const firstAssistant = slot.messages.find((item) => item.role === 'assistant' && item.content.trim())
      if (firstUser) {
        params.titledSessions.add(saved.id)
        params.onAutoTitle(saved.id, saved.name, firstUser.content, firstAssistant?.content || '')
      }
    }
  } catch (reason) {
    if (owner === params.ownerId() && generation === params.cloudGeneration()) {
      params.onSyncError(readableError(reason, '云端同步失败，请保留页面并重试'))
    }
  } finally {
    if (owner === params.ownerId() && generation === params.cloudGeneration()) {
      params.saving.delete(target)
      params.onSyncing(false)
    }
  }
}
