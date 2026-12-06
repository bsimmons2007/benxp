import { refreshBadge } from './lib.js'

chrome.runtime.onInstalled.addListener(() => { chrome.alarms.create('ring', { periodInMinutes: 15 }); refreshBadge() })
chrome.runtime.onStartup.addListener(() => { chrome.alarms.create('ring', { periodInMinutes: 15 }); refreshBadge() })
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'ring') refreshBadge() })
