import { describe, expect, it } from 'vitest';
import {
  findDownstreamAssets,
  findUpstreamRootAsset,
  type GraphLink,
} from '../../Modules/Core/services/rcaEngine.js';

describe('Motor de Correlación de Causa Raíz (RCA) sobre AssetLinks', () => {
  const sampleLinks: GraphLink[] = [
    { sourceAssetId: 'ups-1', targetAssetId: 'sw-1', linkType: 'PoweredBy' },
    { sourceAssetId: 'ups-1', targetAssetId: 'olt-1', linkType: 'PoweredBy' },
    { sourceAssetId: 'sw-1', targetAssetId: 'radio-a', linkType: 'ConnectedTo' },
    { sourceAssetId: 'radio-a', targetAssetId: 'radio-b', linkType: 'UplinkVia' },
    { sourceAssetId: 'radio-b', targetAssetId: 'ap-1', linkType: 'ConnectedTo' },
  ];

  it('identifica todos los activos dependientes aguas abajo ante caída de una UPS', () => {
    const downstream = findDownstreamAssets('ups-1', sampleLinks);
    expect(new Set(downstream)).toEqual(
      new Set(['sw-1', 'olt-1', 'radio-a', 'radio-b', 'ap-1']),
    );
  });

  it('identifica el ancestro raíz más alto ya offline desde un equipo de borde', () => {
    const offline = new Set(['ups-1', 'sw-1', 'ap-1']);
    const root = findUpstreamRootAsset('ap-1', sampleLinks, offline);
    expect(root).toBe('ups-1');
  });

  it('no entra en bucle infinito si el grafo contiene ciclos', () => {
    const cyclic: GraphLink[] = [
      { sourceAssetId: 'a', targetAssetId: 'b', linkType: 'ConnectedTo' },
      { sourceAssetId: 'b', targetAssetId: 'c', linkType: 'ConnectedTo' },
      { sourceAssetId: 'c', targetAssetId: 'a', linkType: 'ConnectedTo' },
    ];
    const downstream = findDownstreamAssets('a', cyclic);
    expect(downstream).toEqual(['b', 'c']);
  });
});
