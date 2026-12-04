import { Platform } from 'react-native';
import * as Location from 'expo-location';

// Browsers only share the location with https pages (and localhost).
export function locationBlockedReason() {
  if (Platform.OS !== 'web') return '';
  if (typeof window !== 'undefined' && !window.isSecureContext) return '이 주소(http)에서는 브라우저가 위치를 알려 주지 않아요. 앱이나 https 주소에서 인증해 주세요.';
  return '';
}

function browserPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('이 브라우저는 위치를 지원하지 않아요.')); return; }
    navigator.geolocation.getCurrentPosition(resolve, (error) => reject(new Error(error.code === 1
      ? '위치 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요.'
      : '위치를 찾지 못했어요. 창가나 밖에서 다시 시도해 주세요.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });
}

// Asked for only when the person presses the button; never in the background.
export async function currentPosition() {
  const blocked = locationBlockedReason();
  if (blocked) throw new Error(blocked);
  let position;
  if (Platform.OS === 'web') position = await browserPosition();
  else {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) throw new Error('위치 권한이 꺼져 있어요. 휴대폰 설정에서 허용해 주세요.');
    position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  }
  const { latitude, longitude, accuracy } = position.coords;
  return { lat: latitude, lng: longitude, accuracy: accuracy ?? 0 };
}

export function distanceLabel(km) {
  if (km == null) return '';
  if (km < 1) return `${Math.max(1, Math.round(km * 10)) * 100}m`;
  return km < 10 ? `${km.toFixed(1)}km` : `${Math.round(km)}km`;
}

export function timeAgo(iso) {
  if (!iso) return '';
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`;
  if (minutes < 60 * 24 * 30) return `${Math.floor(minutes / 60 / 24)}일 전`;
  return new Date(iso).toLocaleDateString('ko-KR');
}
