// Decode outside the UI thread. Transfer the bitmap rather than copying pixels.
self.onmessage = async (e: MessageEvent<{id: number; blob: Blob}>) => {
  const {id, blob} = e.data;
  let image: ImageBitmap | undefined;
  try {
    image = await createImageBitmap(blob);
    self.postMessage({id, image}, {transfer: [image]});
  } catch {
    image?.close();
    self.postMessage({id});
  }
};
export {};
