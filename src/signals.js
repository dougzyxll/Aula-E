// O PostgreSQL distribui invalidações entre réplicas. O conteúdo continua protegido nas consultas.
import { all, transaction, postgres } from './db.js';
export async function subscribe(onUpdate) {
  if (!postgres) return;
  const {
    Client
  } = await import('pg');
  async function connect() {
    const client = new Client({
      connectionString: process.env.DATABASE_URL
    });
    client.on('error', () => {});
    client.once('end', () => setTimeout(connect, 1500).unref());
    client.on('notification', msg => {
      try {
        const {
          tenant,
          target
        } = JSON.parse(msg.payload);
        onUpdate(tenant, target);
      } catch {}
    });
    try {
      await client.connect();
      await client.query('LISTEN aulae_signals');
    } catch {
      await client.end().catch(() => {});
    }
  }
  await connect();
}
export async function signal(tenant, target, local) {
  if (postgres) await transaction(() => all("SELECT pg_notify('aulae_signals',?)", JSON.stringify({
    tenant,
    target
  })));else local(tenant, target);
}
