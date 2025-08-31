const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const transcriptDiv = document.getElementById('transcript');

let isRecording = false;

// Get the current tabId when the side panel is loaded
let currentTabId = null;
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  currentTabId = tabs[0].id;
});

// Listen for messages from the service worker
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'updateTranscript') {
    transcriptDiv.textContent += request.text + ' ';
    transcriptDiv.scrollTop = transcriptDiv.scrollHeight; // Auto-scroll
  }
});

startBtn.addEventListener('click', () => {
  if (!isRecording) {
    isRecording = true;
    startBtn.style.display = 'none';
    stopBtn.style.display = 'inline-block';
    transcriptDiv.textContent = ''; // Clear previous transcript

    // Send the tabId along with the message
    chrome.runtime.sendMessage({ action: 'startRecording', tabId: currentTabId });
  }
});

stopBtn.addEventListener('click', () => {
  if (isRecording) {
    isRecording = false;
    startBtn.style.display = 'inline-block';
    stopBtn.style.display = 'none';

    // Send a message to the service worker to stop recording
    chrome.runtime.sendMessage({ action: 'stopRecording' });
  }
});