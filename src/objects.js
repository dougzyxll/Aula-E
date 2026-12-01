// Adaptador opcional para um bucket privado. A API verifica a permissão antes da leitura.
let sdk, client;
async function storage() {
  sdk ??= await import('@aws-sdk/client-s3');
  client ??= new sdk.S3Client({
    region: process.env.AWS_REGION || 'us-east-1',
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_PATH_STYLE === 'true'
  });
  return client;
}
export async function storeObject(key, bytes, mime) {
  const s = await storage();
  await s.send(new sdk.PutObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: key,
    Body: bytes,
    ContentType: mime
  }));
  return 's3:' + key;
}
export async function readObject(href) {
  const s = await storage();
  const r = await s.send(new sdk.GetObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: href.slice(3)
  }));
  return Buffer.from(await r.Body.transformToByteArray());
}
export async function removeObject(href) {
  const s = await storage();
  await s.send(new sdk.DeleteObjectCommand({
    Bucket: process.env.S3_BUCKET,
    Key: href.slice(3)
  }));
}
