import { customType } from 'drizzle-orm/pg-core';

export interface GeoPoint {
  lng: number;
  lat: number;
}

const EWKB_SRID_FLAG = 0x20000000;
const EWKB_GEOM_TYPE_MASK = 0x0fffffff;
const EWKB_POINT_TYPE = 1;
const EWKT_POINT_RE =
  /^\s*(?:SRID=4326;\s*)?POINT\s*\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)\s*$/i;
const HEX_RE = /^[0-9a-fA-F]+$/;

function assertValidWgs84(lng: number, lat: number): void {
  if (
    !Number.isFinite(lng) ||
    !Number.isFinite(lat) ||
    lng < -180 ||
    lng > 180 ||
    lat < -90 ||
    lat > 90
  ) {
    throw new Error(`Invalid WGS84 coordinate: lng=${lng}, lat=${lat}`);
  }
}

export const geographyPoint4326 = customType<{
  data: GeoPoint;
  driverData: string;
}>({
  dataType() {
    return 'geography(Point,4326)';
  },
  toDriver(value: GeoPoint): string {
    assertValidWgs84(value.lng, value.lat);
    return `SRID=4326;POINT(${value.lng} ${value.lat})`;
  },
  fromDriver(value: string): GeoPoint {
    if (typeof value !== 'string') {
      throw new Error('Unable to parse PostGIS geography point: expected string');
    }

    const wktMatch = EWKT_POINT_RE.exec(value);
    if (wktMatch) {
      const lng = Number(wktMatch[1]);
      const lat = Number(wktMatch[2]);
      assertValidWgs84(lng, lat);
      return { lng, lat };
    }

    if (value.length % 2 === 0 && HEX_RE.test(value)) {
      const buf = Buffer.from(value, 'hex');
      if (buf.length >= 21) {
        const byteOrder = buf.readUInt8(0);
        if (byteOrder === 0 || byteOrder === 1) {
          const littleEndian = byteOrder === 1;
          const rawType = littleEndian ? buf.readUInt32LE(1) : buf.readUInt32BE(1);
          const geomType = rawType & EWKB_GEOM_TYPE_MASK;
          const hasSrid = (rawType & EWKB_SRID_FLAG) !== 0;
          const offset = hasSrid ? 9 : 5;
          if (geomType === EWKB_POINT_TYPE && buf.length >= offset + 16) {
            const lng = littleEndian ? buf.readDoubleLE(offset) : buf.readDoubleBE(offset);
            const lat = littleEndian
              ? buf.readDoubleLE(offset + 8)
              : buf.readDoubleBE(offset + 8);
            assertValidWgs84(lng, lat);
            return { lng, lat };
          }
        }
      }
    }

    throw new Error(`Unable to parse PostGIS geography point: ${value.slice(0, 48)}`);
  },
});
