import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../BuildingBlocks/Security/password.js';
import { decryptSecret, encryptSecret, maskSecret } from '../../BuildingBlocks/Security/crypto.js';
import {
  sanitizeDeviceParam,
  sanitizeInterfaceName,
  sanitizeVlanId,
} from '../../BuildingBlocks/Security/sanitizer.js';
import { signAccessToken, verifyAccessToken } from '../../BuildingBlocks/Security/jwt.js';

describe('RADAR Security BuildingBlock', () => {
  it('hashea y verifica contraseñas con scrypt en tiempo constante', async () => {
    const hash = await hashPassword('RadarClaveSegura#2026');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('RadarClaveSegura#2026', hash)).toBe(true);
    expect(await verifyPassword('otra-clave', hash)).toBe(false);
  });

  it('cifra y descifra credenciales de equipos con AES-256-GCM y enmascara salida', () => {
    const masterKey = 'clave-maestra-de-prueba-32-caracteres-ok';
    const cipher = encryptSecret('snmp-community-privada', masterKey);
    expect(cipher.startsWith('v1:')).toBe(true);
    expect(cipher).not.toContain('snmp-community-privada');
    expect(decryptSecret(cipher, masterKey)).toBe('snmp-community-privada');

    expect(() => decryptSecret(cipher, 'otra-clave-maestra-totalmente-distinta')).toThrow();
    expect(maskSecret('secret-token-9876')).toEqual({ hasSecret: true, last4: '9876' });
  });

  it('bloquea intentos de Command Injection en parámetros Telnet/SSH', () => {
    expect(sanitizeDeviceParam('ONU-Cliente-104')).toBe('ONU-Cliente-104');
    expect(sanitizeInterfaceName('Gi1/0/24')).toBe('Gi1/0/24');
    expect(sanitizeVlanId('120')).toBe(120);

    expect(() => sanitizeDeviceParam('test; rm -rf /')).toThrow();
    expect(() => sanitizeDeviceParam('onu1\nreboot')).toThrow();
    expect(() => sanitizeDeviceParam('foo | cat /etc/passwd')).toThrow();
    expect(() => sanitizeInterfaceName('eth0 && shutdown')).toThrow();
    expect(() => sanitizeVlanId(5000)).toThrow();
  });

  it('firma y valida JWT Access Token con claims Multi-Tenant', async () => {
    const secret = 'jwt-secret-test-de-alta-entropia-para-vitest-2026';
    const token = await signAccessToken(
      {
        sub: 'user-1',
        tenantId: 'tenant-1',
        username: 'operador',
        roleId: 'role-1',
        roleName: 'Operador NOC',
        isSuperAdmin: false,
        permissions: ['core.dashboard.read'],
      },
      secret,
    );
    const claims = await verifyAccessToken(token, secret);
    expect(claims.sub).toBe('user-1');
    expect(claims.tenantId).toBe('tenant-1');
    expect(claims.permissions).toContain('core.dashboard.read');
  });
});
