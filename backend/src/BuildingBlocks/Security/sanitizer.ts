const FORBIDDEN_SHELL_CHARS = /[\r\n;|&`$<>\\]/;
const SAFE_CLI_PARAM = /^[a-zA-Z0-9._:/\-\s]{1,120}$/;
const SAFE_INTERFACE_NAME = /^[a-zA-Z0-9/_.:-]{1,64}$/;
const SAFE_VLAN_ID = /^[1-9][0-9]{0,3}$/;

export function sanitizeDeviceParam(value: string, fieldName = 'param'): string {
  const trimmed = value.trim();
  if (!trimmed || FORBIDDEN_SHELL_CHARS.test(trimmed) || !SAFE_CLI_PARAM.test(trimmed)) {
    throw new Error(`Parámetro '${fieldName}' rechazado por política anti-Command Injection`);
  }
  return trimmed;
}

export function sanitizeInterfaceName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || FORBIDDEN_SHELL_CHARS.test(trimmed) || !SAFE_INTERFACE_NAME.test(trimmed)) {
    throw new Error('Nombre de interfaz inválido o inseguro');
  }
  return trimmed;
}

export function sanitizeVlanId(value: string | number): number {
  const str = String(value).trim();
  if (!SAFE_VLAN_ID.test(str)) {
    throw new Error('VLAN ID inválido');
  }
  const num = Number(str);
  if (num < 1 || num > 4094) {
    throw new Error('VLAN ID fuera de rango (1-4094)');
  }
  return num;
}
