import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { COLORS, themedStyles } from '../theme';

const AvatarContext = createContext({ photos: {}, want: () => {}, setPhoto: () => {}, clear: () => {} });
const REFRESH_AFTER = 5 * 60 * 1000;

// Collects the people on screen and asks the server for their photos in one request.
export function AvatarProvider({ load, children }) {
  const [photos, setPhotos] = useState({});
  const asked = useRef({});
  const waiting = useRef(new Set());
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const value = useMemo(() => ({
    photos,
    want(userId) {
      if (!userId || Date.now() - (asked.current[userId] || 0) < REFRESH_AFTER) return;
      asked.current[userId] = Date.now();
      waiting.current.add(userId);
      clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const ids = [...waiting.current].slice(0, 100);
        ids.forEach((id) => waiting.current.delete(id));
        try {
          const found = await load(ids);
          setPhotos((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, found[id] || ''])) }));
        } catch (e) { console.warn('Could not load profile photos:', e?.message || e); }
      }, 60);
    },
    setPhoto(userId, url) {
      asked.current[userId] = Date.now();
      setPhotos((prev) => ({ ...prev, [userId]: url || '' }));
    },
    clear() { asked.current = {}; waiting.current.clear(); setPhotos({}); },
  }), [photos]);
  return <AvatarContext.Provider value={value}>{children}</AvatarContext.Provider>;
}

export const useAvatars = () => useContext(AvatarContext);

// Without a userId (anonymous people) it always shows the plain mark, never a photo.
export function Avatar({ userId, name, size = 48, room = false }) {
  const { photos, want } = useContext(AvatarContext);
  useEffect(() => { want(userId); }, [userId]);
  const url = userId ? photos[userId] : '';
  const shape = { width: size, height: size, borderRadius: Math.round(size * 0.38) };
  if (url) return <Image accessibilityLabel={(name || '사용자') + ' 프로필 사진'} source={{ uri: url }} style={[styles.box, shape]} resizeMode="cover" />;
  return <View style={[styles.box, shape, room && styles.room]}><Text style={[styles.letter, { fontSize: Math.round(size * 0.38) }]}>{(name || '?').trim().slice(0, 1)}</Text></View>;
}

const styles = themedStyles(() => ({
  box: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  room: { backgroundColor: COLORS.accentSoft },
  letter: { color: COLORS.accentText, fontWeight: '800' },
}));
