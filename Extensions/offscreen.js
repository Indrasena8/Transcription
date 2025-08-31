let mediaStream;
let audioContext;
let audioProcessor;

// Listen for messages from the background script
chrome.runtime.onMessage.addListener(async (request) => {
  if (request.type === 'start-capture' && request.targetId) {
    try {
      // Get the media stream from the target tab using the streamId
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: 'tab',
            chromeMediaSourceId: request.targetId
          }
        },
        video: false
      });

      // Send a message back to the background script to confirm capture has started
      chrome.runtime.sendMessage({ type: 'capture-started' });

      // Start the audio processing
      startProcessing(mediaStream);
    } catch (error) {
      console.error('Failed to get media stream:', error);
      chrome.runtime.sendMessage({ type: 'capture-failed' });
    }
  } else if (request.type === 'stop-capture') {
    // Stop the audio processing and close the stream
    stopProcessing();
  }
});

// Starts the audio processing using the Web Audio API
function startProcessing(stream) {
  audioContext = new AudioContext();

  // Add a listener to the AudioContext state change.
  audioContext.addEventListener('statechange', () => {
    console.log(`AudioContext state: ${audioContext.state}`);
  });

  // Create a MediaStreamSourceNode from the captured audio stream
  const source = audioContext.createMediaStreamSource(stream);

  // Add the custom AudioWorklet processor
  audioContext.audioWorklet.addModule('audio-processor.js').then(() => {
    audioProcessor = new AudioWorkletNode(audioContext, 'audio-processor');

    // Send audio data from the processor to the background script
    audioProcessor.port.onmessage = (event) => {
      chrome.runtime.sendMessage({
        type: 'audio-data',
        chunk: event.data
      });
    };

    // Connect the nodes: source -> processor -> destination
    source.connect(audioProcessor);
    audioProcessor.connect(audioContext.destination);
    console.log('Audio processing started successfully.');
  }).catch(e => {
    console.error('Failed to load audio worklet module:', e);
  });
}

// Stops the audio processing
function stopProcessing() {
  if (audioContext && audioContext.state !== 'closed') {
    audioContext.close().then(() => {
      console.log('AudioContext closed.');
    });
  }
  // Stop all tracks on the media stream
  if (mediaStream) {
    mediaStream.getTracks().forEach(track => track.stop());
    console.log('MediaStream tracks stopped.');
  }
}