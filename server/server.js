const WebSocket = require('ws');
const speech = require('@google-cloud/speech');
const path = require('path');

// Set up the WebSocket server
const wss = new WebSocket.Server({ port: 8080 });
console.log('WebSocket server started on port 8080.');

// Path to your service account key
const serviceAccountKeyPath = path.join(__dirname, 'key.json');

// Create a new Speech-to-Text client, explicitly providing the path to the key file
const client = new speech.SpeechClient({
  keyFile: serviceAccountKeyPath
});

// Configure the streaming API request
const request = {
  config: {
    encoding: 'LINEAR16', // The format of your audio data
    sampleRateHertz: 48000, // Make sure this matches your audio capture rate
    languageCode: 'en-US',
  },
  interimResults: true, // Get real-time updates
};

wss.on('connection', ws => {
  console.log('Client connected.');

  const recognizeStream = client
    .streamingRecognize(request)
    .on('error', err => {
      // Handle the error gracefully
      console.error('Google API Stream Error:', err);
      // If an error occurs, close the WebSocket
      ws.close();
    })
    .on('data', data => {
      const transcript = data.results[0]?.alternatives[0]?.transcript;
      if (transcript) {
        // Only send if the WebSocket is still open
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'transcript', text: transcript }));
        }
      }
    });

  ws.on('message', message => {
    // Only write to the stream if it's still writable
    if (!recognizeStream.destroyed) {
      recognizeStream.write(message);
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected.');
    // End the Google API stream when the client disconnects
    recognizeStream.end();
  });
});