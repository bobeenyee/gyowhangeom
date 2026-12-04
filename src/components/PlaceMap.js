import React, { useState } from 'react';
import { Image, Platform, Pressable, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, themedStyles } from '../theme';

const TILE = 256;
const HEADERS = Platform.OS === 'web' ? undefined : { 'User-Agent': 'gyohwanjeom/0.1' };

const toPixel = (lat, lng, zoom) => {
  const size = TILE * 2 ** zoom, sin = Math.sin(lat * Math.PI / 180);
  return { x: (lng + 180) / 360 * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
};
const toPlace = (x, y, zoom) => {
  const size = TILE * 2 ** zoom;
  return { lng: x / size * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) * 180 / Math.PI };
};

// A small map made of plain OpenStreetMap images, so it works the same on iOS, Android and the web.
// With onPick, tapping the map moves the pin there.
export function PlaceMap({ lat, lng, height = 180, onPick }) {
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(15);
  const center = toPixel(lat, lng, zoom);
  const left = center.x - width / 2, top = center.y - height / 2;
  const tiles = [];
  if (width > 0) {
    const last = 2 ** zoom;
    for (let tx = Math.floor(left / TILE); tx * TILE < left + width; tx += 1) {
      for (let ty = Math.max(0, Math.floor(top / TILE)); ty * TILE < top + height && ty < last; ty += 1) {
        tiles.push({ key: `${zoom}/${tx}/${ty}`, uri: `https://tile.openstreetmap.org/${zoom}/${((tx % last) + last) % last}/${ty}.png`, x: tx * TILE - left, y: ty * TILE - top });
      }
    }
  }
  const pick = (event) => {
    if (!onPick) return;
    const { locationX, locationY, offsetX, offsetY } = event.nativeEvent;
    const x = locationX ?? offsetX, y = locationY ?? offsetY;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    onPick(toPlace(left + x, top + y, zoom));
  };
  return (
    <View style={[styles.frame, { height }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <View pointerEvents="none" style={styles.fill}>
        {tiles.map((tile) => <Image key={tile.key} source={{ uri: tile.uri, headers: HEADERS }} style={[styles.tile, { left: tile.x, top: tile.y }]} />)}
        <View style={styles.pin}><View style={styles.pinHead} /><View style={styles.pinStem} /></View>
      </View>
      {onPick && <Pressable accessibilityRole="button" accessibilityLabel="지도를 눌러 거래 장소 정하기" style={styles.fill} onPress={pick} />}
      <View style={styles.zoom}>
        {[['+', 1], ['−', -1]].map(([label, step]) => (
          <TouchableOpacity key={label} accessibilityRole="button" accessibilityLabel={step > 0 ? '지도 확대' : '지도 축소'} style={styles.zoomButton} onPress={() => setZoom((value) => Math.min(18, Math.max(9, value + step)))}><Text style={styles.zoomText}>{label}</Text></TouchableOpacity>
        ))}
      </View>
      <Text pointerEvents="none" style={styles.credit}>© OpenStreetMap</Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  frame: { width: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  tile: { position: 'absolute', width: TILE, height: TILE },
  pin: { position: 'absolute', left: '50%', top: '50%', width: 24, height: 34, marginLeft: -12, marginTop: -34, alignItems: 'center' },
  pinHead: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#DDF40F', borderWidth: 5, borderColor: '#161819' },
  pinStem: { width: 4, height: 10, backgroundColor: '#161819' },
  zoom: { position: 'absolute', right: 8, top: 8, gap: 6 },
  zoomButton: { width: 34, height: 34, borderRadius: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center' },
  zoomText: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  credit: { position: 'absolute', right: 6, bottom: 4, fontSize: 9, color: '#333333', backgroundColor: 'rgba(255,255,255,0.75)', paddingHorizontal: 4, borderRadius: 4 },
}));
