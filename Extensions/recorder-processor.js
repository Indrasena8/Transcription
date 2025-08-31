class RecorderProcessor extends AudioWorkletProcessor {
  process(inputs, outputs, parameters) {
    const input = inputs[0];
    if (input.length > 0) {
      const audioData = input[0];
      // You would send this audioData to your service worker
      // or a transcription API from here.
      // For now, let's just log it.
      console.log('AudioWorkletProcessor: received chunk of size', audioData.length);
      
      // Send the data back to the main thread via a MessagePort
      this.port.postMessage(audioData);
    }
    return true; // Keep the processor active
  }
}

registerProcessor('recorder-processor', RecorderProcessor);