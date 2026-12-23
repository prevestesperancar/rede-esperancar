import { createECDH, hkdfSync } from "node:crypto";
import webpush from "web-push";
import { prisma } from "@/lib/prisma";

// As chaves dos avisos saem do segredo que o site já tem: nada novo para guardar.
let chaves: { publica: string; privada: string } | null = null;
export function chavesPush() {
  if (chaves) return chaves;
  if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET ausente.");
  const ecdh = createECDH("prime256v1");
  const privada = Buffer.from(hkdfSync("sha256", process.env.AUTH_SECRET, "rede-esperancar", "avisos-push-v1", 32));
  ecdh.setPrivateKey(privada);
  chaves = { publica: ecdh.getPublicKey().toString("base64url"), privada: privada.toString("base64url") };
  return chaves;
}

// Só aceita os serviços oficiais dos navegadores, para o site nunca chamar um endereço qualquer.
export function enderecoPushValido(endereco: string): boolean {
  try {
    const u = new URL(endereco);
    return (
      u.protocol === "https:" && !u.port && !u.username && endereco.length < 1000 &&
      (["fcm.googleapis.com", "updates.push.services.mozilla.com"].includes(u.hostname) || u.hostname.endsWith(".push.apple.com") || u.hostname.endsWith(".notify.windows.com"))
    );
  } catch {
    return false;
  }
}

export async function enviarPush(userIds: string[], aviso: { titulo: string; texto: string; link: string }, validadeS: number) {
  const { publica, privada } = chavesPush();
  const aparelhos = await prisma.assinaturaPush.findMany({ where: { userId: { in: userIds } } });
  const mortos: string[] = [];
  let enviados = 0;
  const fila = [...aparelhos];
  const trabalhar = async () => {
    for (let a = fila.shift(); a; a = fila.shift()) {
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(aviso), {
          TTL: validadeS, urgency: "high", timeout: 8000,
          vapidDetails: { subject: "https://rede-esperancar.vercel.app", publicKey: publica, privateKey: privada },
        });
        enviados++;
      } catch (e) {
        const codigo = (e as { statusCode?: number }).statusCode;
        if (codigo === 404 || codigo === 410) mortos.push(a.id);
        else console.error("Push: falha", codigo ?? "sem resposta");
      }
    }
  };
  await Promise.all(Array.from({ length: 20 }, trabalhar));
  if (mortos.length) await prisma.assinaturaPush.deleteMany({ where: { id: { in: mortos } } });
  return enviados;
}
