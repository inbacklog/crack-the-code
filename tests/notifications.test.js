import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
test('turn notifications replace only this tab’s previous alert and focus the correct room', async () => {
  const handlers = {}, alerts = new Map(), focused = []
  const registration = {
    getNotifications({tag}) { return alerts.has(tag) ? [alerts.get(tag)] : [] },
    showNotification(title, options) {
      const {tag} = options
      alerts.set(tag, {title, ...options, close: () => alerts.delete(tag)})
    },
  }
  const self = {
    registration,
    addEventListener(type, fn) { handlers[type] = fn },
    clients: { get(id) { return Promise.resolve({focus: () => focused.push(id)}) } },
  }
  runInNewContext(await readFile(new URL('../sw.js',import.meta.url),'utf8'), {self})
  const emit = (type,event) => new Promise(resolve => handlers[type]({...event,waitUntil:resolve}))
  const turn = (id, show, greek, visibilityState='hidden') => emit('message', {
    source:{id,visibilityState}, data:{type:'turn',show,greek},
  })
  await turn('alpha',true,false,'visible')
  assert.equal(alerts.size,0)
  await turn('alpha',true,false)
  await turn('beta',true,true)
  await turn('alpha',false,false)
  assert.equal(alerts.size,1)
  const [notification] = alerts.values()
  assert.match(notification.body,/σειρά/)
  assert.equal(notification.data.client,'beta')
  await emit('notificationclick',{notification})
  assert.deepEqual(focused,['beta'])
  assert.equal(alerts.size,0)
})
