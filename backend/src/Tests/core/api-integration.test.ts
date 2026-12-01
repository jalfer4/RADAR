import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildRadarApp, type RadarAppInstance } from '../../Host/Api/app.js';

describe('RADAR Core — Flujo End-to-End (Setup, Auth Zero Trust, Topología, RCA y Auditoría)', () => {
  let instance: RadarAppInstance;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    instance = await buildRadarApp({
      inMemoryDb: true,
      configOverrides: {
        nodeEnv: 'test',
        cookieSecure: false,
        logLevel: 'silent',
      },
    });
  });

  afterAll(async () => {
    await instance.close();
  });

  it('ejecuta ciclo completo: Setup Wizard → Login → Refresh con detección de reuso → RCA → Auditoría', async () => {
    const { app } = instance;

    // 1. Estado inicial sin tenants requiere setup
    const statusBefore = await app.inject({ method: 'GET', url: '/api/v1/setup/status' });
    expect(statusBefore.statusCode).toBe(200);
    expect(statusBefore.json()).toEqual({ initialized: false, requiresSetup: true });

    // 2. Inicializar RADAR vía Setup Wizard con topología genérica de muestra
    const initRes = await app.inject({
      method: 'POST',
      url: '/api/v1/setup/initialize',
      payload: {
        organizationName: 'ISP Prueba SA',
        commercialName: 'RADAR Test NOC',
        slug: 'isp-prueba',
        primaryColor: '#06b6d4',
        accentColor: '#6366f1',
        timezone: 'America/Argentina/Buenos_Aires',
        language: 'es',
        enabledModules: ['core', 'wifi'],
        adminFullName: 'Admin Test',
        adminUsername: 'admin',
        adminEmail: 'admin@prueba.local',
        adminPassword: 'PasswordSeguro2026!',
        seedSampleTopology: true,
      },
    });
    expect(initRes.statusCode).toBe(201);

    // 3. Login y obtención de Access Token + Cookie HttpOnly
    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { username: 'admin', password: 'PasswordSeguro2026!' },
    });
    expect(loginRes.statusCode).toBe(200);
    const loginBody = loginRes.json();
    const accessToken = loginBody.accessToken as string;
    expect(accessToken).toBeTruthy();

    const setCookie = loginRes.headers['set-cookie'];
    const rawCookie = Array.isArray(setCookie) ? setCookie[0] : String(setCookie);
    expect(rawCookie).toContain('radar_refresh_token=');
    expect(rawCookie.toLowerCase()).toContain('httponly');
    const cookieHeader = rawCookie.split(';')[0];

    // 4. Rotación de Refresh Token y detección de reuso del token viejo
    const refreshOk = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      headers: { cookie: cookieHeader },
    });
    expect(refreshOk.statusCode).toBe(200);

    const refreshReused = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      headers: { cookie: cookieHeader },
    });
    expect(refreshReused.statusCode).toBe(401);

    // 5. Verificar Topología precargada y disparar caída en UPS raíz -> RCA agrupa dependientes
    const topoRes = await app.inject({
      method: 'GET',
      url: '/api/v1/topology/graph',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(topoRes.statusCode).toBe(200);
    const topo = topoRes.json() as {
      nodes: Array<{ id: string; name: string; assetType: string }>;
      edges: unknown[];
    };
    expect(topo.nodes.length).toBeGreaterThanOrEqual(6);
    expect(topo.edges.length).toBeGreaterThanOrEqual(6);

    const ups = topo.nodes.find((n) => n.assetType === 'Ups');
    expect(ups).toBeTruthy();

    const failRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/assets/${ups!.id}/status`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { operationalStatus: 'offline' },
    });
    expect(failRes.statusCode).toBe(200);
    const failBody = failRes.json() as { rca: { rootAlertId: string; impactedAssetIds: string[] } };
    expect(failBody.rca.rootAlertId).toBeTruthy();
    expect(failBody.rca.impactedAssetIds.length).toBeGreaterThanOrEqual(4);

    // 6. Recuperar UPS -> resuelve alerta automáticamente
    const recoverRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/assets/${ups!.id}/status`,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { operationalStatus: 'online' },
    });
    expect(recoverRes.statusCode).toBe(200);
    expect(recoverRes.json().rca.resolvedAlertIds.length).toBeGreaterThanOrEqual(1);

    // 7. Manuales de /ayuda filtrados por licencia (solo core y wifi habilitados)
    const helpRes = await app.inject({
      method: 'GET',
      url: '/api/v1/help/manuals',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(helpRes.statusCode).toBe(200);
    const manuals = helpRes.json() as Array<{ moduleCode: string }>;
    expect(manuals.every((m) => m.moduleCode === 'core' || m.moduleCode === 'wifi')).toBe(true);

    // 8. Auditoría Inmutable registró las operaciones
    const auditRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/audit-logs',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(auditRes.statusCode).toBe(200);
    const logs = auditRes.json() as Array<{ action: string }>;
    expect(logs.some((l) => l.action === 'setup.initialize')).toBe(true);
    expect(logs.some((l) => l.action === 'asset.status_change')).toBe(true);
    expect(logs.some((l) => l.action === 'auth.refresh_reuse_detected')).toBe(true);
  });
});
