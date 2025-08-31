let mediaStream;
let audioContext;
let ws;
let recorderNode;

async function hasOffscreenDocument() {
  const clients = await self.clients.matchAll({
    includeUncontrolled: true,
    type: 'window'
  });
  return clients.some(client => client.url === chrome.runtime.getURL('offscreen.html'));
}

chrome.action.onClicked.addListener(async (tab) => {
  const tabId = tab.id;
  await chrome.sidePanel.open({ tabId: tabId });
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startRecording') {
    startCapture(request.tabId);
  } else if (request.action === 'stopRecording') {
    stopCapture();
  } else if (request.type === 'audio-data') {
    // This is the core logic. Send audio data to the WebSocket
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(request.chunk);
    }
  }
});

async function startCapture(tabId) {
  console.log('Received tabId:', tabId);
  try {
    // 1. Create the WebSocket connection
    ws = new WebSocket('ws://localhost:8080');

    // 2. Wait for the connection to open before proceeding
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    // background.js (add this inside startCapture function, after ws is opened)
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.transcript) {
        // Send a message to the side panel to update the transcript
        chrome.runtime.sendMessage({
          action: 'updateTranscript',
          text: data.transcript
        });
      }
    };
    
    console.log('WebSocket connection established. Proceeding with audio capture.');

    // 3. Check for the offscreen document and create it if necessary
    if (!await hasOffscreenDocument()) {
      await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['USER_MEDIA'],
        justification: 'To capture audio for transcription.'
      });
    }

    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
    if (!streamId) {
      throw new Error('Could not get stream ID from the active tab. Is there an audio source?');
    }

    // 4. Send the start-capture message and wait for a response
    const captureStarted = new Promise((resolve, reject) => {
      const messageListener = (request, sender, sendResponse) => {
        if (request.type === 'capture-started') {
          chrome.runtime.onMessage.removeListener(messageListener);
          resolve();
        } else if (request.type === 'capture-failed') {
          chrome.runtime.onMessage.removeListener(messageListener);
          reject(new Error('Offscreen capture failed.'));
        }
      };
      chrome.runtime.onMessage.addListener(messageListener);
      
      chrome.runtime.sendMessage({ type: 'start-capture', targetId: streamId });
    });

    await captureStarted;

    console.log('Capture started successfully.');

  } catch (error) {
    console.error('Error starting recording:', error);
    if (ws) ws.close();
    chrome.runtime.sendMessage({ action: 'updateTranscript', text: `Error: ${error.message}` });
  }
}

function stopCapture() {
  if (ws) {
    ws.close();
  }
  chrome.runtime.sendMessage({ type: 'stop-capture' });
}