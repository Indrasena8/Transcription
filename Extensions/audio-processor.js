// audio-processor.js
class AudioProcessor extends AudioWorkletProcessor {
  process(inputs, outputs, parameters) {
    const inputChannel = inputs[0][0];

    if (inputChannel) {
      // Convert float32 data to 16-bit PCM
      const pcm16 = new Int16Array(inputChannel.length);
      for (let i = 0; i < inputChannel.length; i++) {
        const s = Math.max(-1, Math.min(1, inputChannel[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      this.port.postMessage(pcm16.buffer, [pcm16.buffer]); // Transferable
    }
    return true;
  }
}
registerProcessor('audio-processor', AudioProcessor);