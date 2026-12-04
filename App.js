import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  useWindowDimensions,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AuthScreen, SetupScreen } from './src/components/AuthScreen';
import { Alert, AppAlertHost } from './src/components/AppAlert';
import { ChatSafetyPanel } from './src/components/ChatSafetyPanel';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  COMMUNITY_BOARDS, DEFAULT_FAVORITE_BOARDS, COMMUNITY_ALL_TERMS,
  FavoriteBoardSection, CommunityScopeSelector, CompactCommunityPost, HomeCommunitySection, boardTitle,
} from './src/components/ExchangeCommunitySections';
import { COLORS, themedStyles, setThemeMode, getThemeMode, useThemeMode } from './src/theme';
import { FAQ } from './src/lib/faq';
import { PlaceMap } from './src/components/PlaceMap';
import { Avatar, AvatarProvider, useAvatars } from './src/components/Avatar';
import { currentPosition, locationBlockedReason, distanceLabel, timeAgo } from './src/lib/location';
import { randomNickname } from './src/lib/nickname';
import { searchUniversities, loadUniversity } from './src/lib/universitySearch';
import { supabase, isCloudConfigured, friendlyError, loadAccount, loadPeople, loadPosts, createPost, createComment, reportPost as cloudReportPost, saveProfile as cloudSaveProfile, saveExchange as cloudSaveExchange, saveInterest as cloudSaveInterest, completeOnboarding as cloudCompleteOnboarding, isUniversityEmail, requestUniversityCode, confirmUniversityCode, loadListings, createListing as cloudCreateListing, uploadListingPhoto as cloudUploadListingPhoto, publishListing, deleteListing, loadMarketArea, verifyMarketArea, loadChatListing, loadAvatars, saveAvatar, removeAvatar, setListingStatus as cloudSetListingStatus, startChat as cloudStartChat, loadChats, loadMessages as cloudLoadMessages, sendMessage as cloudSendMessage, loadOpenChatRooms, createOpenChatRoom, joinOpenChatRoom, leaveOpenChatRoom, loadOpenChatMessages, sendOpenChatMessage, reportOpenChatMessage, blockOpenChatUser, loadBlockedOpenChatUsers, unblockOpenChatUser, saveCheck, addChecklistItem, hideChecklistItem, deleteChecklistItem, restoreChecklistDefaults, loadCheckin, saveCheckin, getCheckinSummary, roomKey, distanceKm, searchPeople, isNicknameAvailable, getPerson, loadMyChats, getOpenChatIdentity, setOpenChatIdentity, setOpenChatHandleBlock, loadOpenChatHandleBlocks, startRoomDirectChat, setDirectBlock, isDirectBlocked, loadFriends, requestFriend, respondFriend, removeFriend, startDirectChat, loadDirectChats, loadDirectMessages, sendDirectMessage, reportDirectMessage, loadCheckinMessages, sendCheckinMessage, reportCheckinMessage, setCheckinBlock, loadCheckinBlocks } from './src/lib/cloud';


const YEARS = Array.from({ length: 25 }, (_, index) => 2026 + index);
const TERMS = ['1학기', '2학기', '여름계절학기', '겨울계절학기'];
const WHEEL_ITEM_HEIGHT = 44;

const SAMPLE_USERS = [
  {
    id: 'u1', nickname: '민지', universityId: 'https://ror.org/035b05819', universityName: 'University of Copenhagen',
    city: 'Copenhagen', country: 'Denmark', semester: '2027년 1학기', homeUniversity: '연세대학교', showHomeUniversity: false,
    discoverable: true,
    intro: '여행이랑 카페 좋아해요! 주말에 같이 돌아다닐 친구를 찾고 있어요.',
    interests: ['여행', '카페', '사진'], style: ['계획형', '주말여행 자주', '천천히 구경'], distanceKm: 0,
  },
  {
    id: 'u2', nickname: '서윤', universityId: 'https://ror.org/035b05819', universityName: 'University of Copenhagen',
    city: 'Copenhagen', country: 'Denmark', semester: '2027년 1학기', homeUniversity: '고려대학교', showHomeUniversity: true,
    intro: '코펜하겐 같이 돌아다닐 친구 구해요. 맛집이랑 산책 좋아해요.',
    interests: ['맛집', '산책', '여행메이트'], style: ['즉흥형', '카페 좋아함', '사진 많이 찍음'], distanceKm: 0,
  },
  {
    id: 'u3', nickname: '현우', universityId: 'https://ror.org/05f0yaq80', universityName: 'Copenhagen Business School',
    city: 'Frederiksberg', country: 'Denmark', semester: '2027년 1학기', homeUniversity: '한양대학교', showHomeUniversity: false,
    intro: '축구랑 여행 좋아해요. 주말에 근교 여행 같이 가요.',
    interests: ['축구', '여행', '러닝'], style: ['활동적', '주말여행 자주'], distanceKm: 2,
  },
  {
    id: 'u4', nickname: '하린', universityId: 'itu-cph', universityName: 'IT University of Copenhagen',
    city: 'Copenhagen', country: 'Denmark', semester: '2027년 1학기', homeUniversity: '국민대학교', showHomeUniversity: true,
    intro: '전시랑 맛집 다니는 거 좋아해요. 평일 저녁에도 자주 나가요.',
    interests: ['전시', '맛집', '카페'], style: ['즉흥형', '도시여행', '저녁약속 좋아함'], distanceKm: 5,
  },
  {
    id: 'u5', nickname: '도윤', universityId: 'dtu', universityName: 'Technical University of Denmark',
    city: 'Kongens Lyngby', country: 'Denmark', semester: '2027년 1학기', homeUniversity: '서울대학교', showHomeUniversity: false,
    intro: '자전거 타고 근교 돌아다니는 걸 좋아해요.',
    interests: ['자전거', '여행', '자연'], style: ['활동적', '아침형', '근교여행'], distanceKm: 13,
  },
  {
    id: 'u6', nickname: '수아', universityId: 'aarhus', universityName: 'Aarhus University',
    city: 'Aarhus', country: 'Denmark', semester: '2027년 1학기', homeUniversity: '이화여자대학교', showHomeUniversity: false,
    intro: '덴마크 여기저기 여행 같이 할 친구 찾아요.',
    interests: ['여행', '공연', '맛집'], style: ['계획형', '기차여행', '주말여행 자주'], distanceKm: 188,
  },
];

const INITIAL_POSTS = [
  {
    id: 'p1', category: '질문', title: 'CPR 신청 다들 언제 했어요?', body: '도착하고 바로 해야 하는지, 숙소 계약서 나오고 해야 하는지 궁금해요.',
    meta: '코펜하겐 · 2027년 1학기', time: '8분 전', likes: 7,
    comments: ['저는 입국하고 일주일 뒤에 했어요.', '숙소 서류 준비되면 바로 하는 게 편했어요.'],
  },
  {
    id: 'p2', category: '여행메이트', title: '2월 말 스톡홀름 주말 여행 갈 사람?', body: '금요일 저녁 출발해서 일요일 밤 돌아오는 일정 생각 중이에요. 2~3명 정도 같이 가면 좋을 것 같아요.',
    meta: '덴마크 · 2027년 1학기', time: '21분 전', likes: 12,
    comments: ['저 관심 있어요!', '예산 어느 정도 생각하세요?'],
  },
  {
    id: 'p3', category: '생활', title: '코펜하겐에서 자전거 중고로 어디서 구해요?', body: '교환 한 학기만 탈 거라 너무 비싼 건 부담돼요. 추천 루트 있나요?',
    meta: '코펜하겐', time: '1시간 전', likes: 9, comments: ['페이스북 마켓도 많이 봐요.'],
  },
  {
    id: 'p4', category: '수업', title: 'UCPH 수강신청 변경 기간 질문', body: '첫 주 수업 들어보고 바꾸는 것도 가능한가요?',
    meta: 'University of Copenhagen', time: '2시간 전', likes: 4, comments: [],
  },
];

const MARKET_CATEGORIES = ['전자기기', '생활용품', '가구', '교재', '의류', '이동수단', '기타'];
const LISTING_STATUS = { selling: '판매중', reserved: '예약중', sold: '판매완료' };
const INTEREST_REGIONS = ['유럽', '북미', '아시아', '오세아니아', '남미', '아프리카'];
const COURSE_STATUS = { planned: '수강 예정', ongoing: '수강 중', done: '수강 완료' };

const SAMPLE_LISTINGS = [
  { id: 'l1', sellerId: 'u2', sellerNickname: '서윤', title: '이케아 책상 스탠드', description: '귀국 전에 정리해요. 코펜하겐 시내에서 직거래 가능해요.', priceText: '80 DKK', category: '가구', country: 'Denmark', countryCode: 'DK', city: 'Copenhagen', status: 'selling', time: '10분 전' },
  { id: 'l2', sellerId: 'u3', sellerNickname: '현우', title: '중고 자전거 (자물쇠 포함)', description: '한 학기 탔고 상태 좋아요. 시승 가능해요.', priceText: '600 DKK', category: '이동수단', country: 'Denmark', countryCode: 'DK', city: 'Frederiksberg', status: 'selling', time: '1시간 전' },
  { id: 'l3', sellerId: 'u6', sellerNickname: '수아', title: '전기포트 · 멀티탭 세트', description: '기숙사에서 쓰던 물건이에요.', priceText: '무료나눔', category: '생활용품', country: 'Denmark', countryCode: 'DK', city: 'Aarhus', status: 'reserved', time: '어제' },
];

const SAMPLE_ROOMS = [
  { id: 'r1', title: '코펜하겐 교환학생 모여라', description: '생활 정보랑 번개 약속을 나눠요.', country: 'Denmark', countryCode: 'DK', city: 'Copenhagen', memberCount: 42, isMember: false },
  { id: 'r2', title: '유럽 주말여행 메이트', description: '이번 주말 어디 갈지 같이 정해요.', country: '', countryCode: '', city: '', memberCount: 118, isMember: false },
  { id: 'r3', title: '덴마크 CPR·비자 질문방', description: '서류 준비하면서 막히는 것 물어봐요.', country: 'Denmark', countryCode: 'DK', city: '', memberCount: 27, isMember: false },
];

const SAMPLE_ROOM_MESSAGES = {
  r1: [
    { id: 'm1', senderId: 'u2', senderNickname: '서윤', body: '이번 주 금요일에 뉘하운에서 저녁 드실 분 있나요?' },
    { id: 'm2', senderId: 'u3', senderNickname: '현우', body: '저요! 몇 시쯤 생각하세요?' },
  ],
};

// ids are saved per account (checklist_items.item_key): never reuse or renumber them.
const INITIAL_CHECKLIST = [
  { id: 'c1', group: '서류·비자', title: '여권 유효기간 확인' },
  { id: 'c7', group: '서류·비자', title: '입학허가서 받기' },
  { id: 'c2', group: '서류·비자', title: '비자/거주허가 서류 준비' },
  { id: 'c8', group: '서류·비자', title: '영문 재학·성적 증명서 발급' },
  { id: 'c9', group: '서류·비자', title: '여권·비자 사본과 증명사진 챙기기' },
  { id: 'c3', group: '항공·보험', title: '항공권 예약' },
  { id: 'c10', group: '항공·보험', title: '유학생 보험 가입' },
  { id: 'c11', group: '항공·보험', title: '공항에서 숙소까지 가는 방법 확인' },
  { id: 'c4', group: '주거', title: '기숙사 또는 집 계약 확인' },
  { id: 'c12', group: '주거', title: '입주 날짜와 보증금 확인' },
  { id: 'c13', group: '주거', title: '바로 입주하지 못하면 첫 숙소 예약' },
  { id: 'c5', group: '학교', title: '수강신청 일정 확인' },
  { id: 'c14', group: '학교', title: '본교 학점 인정 절차 확인' },
  { id: 'c15', group: '학교', title: '본교 등록금·파견 서류 제출' },
  { id: 'c16', group: '학교', title: '오리엔테이션 일정 확인' },
  { id: 'c17', group: '돈', title: '한 달 예산 세우기' },
  { id: 'c18', group: '돈', title: '해외 결제되는 카드 준비' },
  { id: 'c19', group: '돈', title: '현지 돈 환전하기' },
  { id: 'c20', group: '건강', title: '필요한 예방접종 확인' },
  { id: 'c21', group: '건강', title: '먹는 약과 영문 처방전 준비' },
  { id: 'c6', group: '생활', title: '현지 유심/eSIM 준비' },
  { id: 'c22', group: '생활', title: '한국 번호 유지·본인인증 방법 정하기' },
  { id: 'c23', group: '생활', title: '콘센트 어댑터 준비' },
  { id: 'c24', group: '생활', title: '날씨에 맞는 옷 챙기기' },
  { id: 'c25', group: '생활', title: '수하물 무게 제한 확인' },
  { id: 'c26', group: '도착 후', title: '거주 등록이 필요한지 확인하고 신청' },
  { id: 'c27', group: '도착 후', title: '학생증 발급' },
  { id: 'c28', group: '도착 후', title: '교통카드 만들기' },
  { id: 'c29', group: '도착 후', title: '현지 은행 계좌가 필요한지 확인' },
  { id: 'c30', group: '도착 후', title: '대사관·긴급 전화번호 저장' },
];

const CHECKIN_RESPONSES = [
  { answer: '1월 18일', count: 4 },
  { answer: '1월 20일', count: 7 },
  { answer: '1월 22일', count: 5 },
  { answer: '1월 25일 이후', count: 8 },
];

const CHECKIN_MESSAGES = [
  '저는 1월 20일 도착해요. 공항에서 시내 같이 갈 분?',
  '1월 22일 저녁 도착인데 같은 날인 분 있나요?',
  '저는 18일! 기숙사 입실 전날이라 하루 호텔 잡았어요.',
];

const CHECKLIST_GROUPS = [...new Set(INITIAL_CHECKLIST.map((item) => item.group))];

// The account's own edits on top of the default list: hidden defaults and added items.
function buildChecklist(checks, edits) {
  const hidden = new Set(edits.filter((edit) => edit.hidden).map((edit) => edit.id));
  const added = edits.filter((edit) => !edit.hidden).map(({ id, title, group }) => ({ id, title, group, custom: true }));
  return [...INITIAL_CHECKLIST.filter((item) => !hidden.has(item.id)), ...added]
    .map((item) => ({ ...item, done: Boolean(checks[item.id]) }));
}

export default function App() {
  // Re-rendering from the top is what makes every screen pick up the new colors.
  const { ready } = useThemeMode();
  if (!ready) return null;
  return <AvatarProvider load={loadAvatars}><MainApp /><AppAlertHost /></AvatarProvider>;
}

function MainApp() {
  const avatars = useAvatars();
  const [started, setStarted] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!isCloudConfigured);
  const [cloudLoading, setCloudLoading] = useState(isCloudConfigured);
  const [people, setPeople] = useState([]);
  const [checkinSummary, setCheckinSummary] = useState([]);
  const [cloudNotice, setCloudNotice] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [screen, setScreen] = useState('home');
  const [exchangeInfo, setExchangeInfo] = useState(null);
  const [exchangeInterest, setExchangeInterest] = useState(null);
  const [verification, setVerification] = useState(null);
  const [listings, setListings] = useState(isCloudConfigured ? [] : SAMPLE_LISTINGS);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketError, setMarketError] = useState('');
  const [selectedListingId, setSelectedListingId] = useState(null);
  const [marketArea, setMarketArea] = useState(null);
  const [areaReturn, setAreaReturn] = useState('market');
  const [chatListingId, setChatListingId] = useState(null);
  const [verifyReturn, setVerifyReturn] = useState('my');
  const [registerReturn, setRegisterReturn] = useState('home');
  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [previewMessages, setPreviewMessages] = useState(isCloudConfigured ? {} : SAMPLE_ROOM_MESSAGES);
  const [rooms, setRooms] = useState(isCloudConfigured ? [] : SAMPLE_ROOMS);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState('');
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [profileReturn, setProfileReturn] = useState('find');
  const [roomIdentity, setRoomIdentity] = useState(null);
  const [myChats, setMyChats] = useState([]);
  const [chatsError, setChatsError] = useState('');
  const [chatsLoaded, setChatsLoaded] = useState(false);
  const [chatSeen, setChatSeen] = useState(null);
  const [chatBanner, setChatBanner] = useState(null);
  const [roomReturn, setRoomReturn] = useState('openChat');
  const [marketChatReturn, setMarketChatReturn] = useState('chats');
  const chatsRef = useRef({ known: null, openKey: '', justLeft: '' });
  const [friends, setFriends] = useState([]);
  const [directChats, setDirectChats] = useState([]);
  const [selectedDirect, setSelectedDirect] = useState(null);
  const [directReturn, setDirectReturn] = useState('friends');
  const [faqReturn, setFaqReturn] = useState('home');
  const [posts, setPosts] = useState(isCloudConfigured ? [] : INITIAL_POSTS);
  const [communityScope, setCommunityScope] = useState('all');
  const [communityBoard, setCommunityBoard] = useState('전체');
  const [communitySemester, setCommunitySemester] = useState(null);
  const [favoriteBoards, setFavoriteBoards] = useState(DEFAULT_FAVORITE_BOARDS);
  const [favoritesForAccount, setFavoritesForAccount] = useState(null);
  const [postReturnScreen, setPostReturnScreen] = useState('community');
  const [postsLoading, setPostsLoading] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [checks, setChecks] = useState({});
  const [checklistEdits, setChecklistEdits] = useState([]);
  const checklist = useMemo(() => buildChecklist(checks, checklistEdits), [checks, checklistEdits]);
  const [checkinAnswer, setCheckinAnswer] = useState('');
  const [profile, setProfile] = useState({
    onboardingDone: false,
    nickname: isCloudConfigured ? '교환학생' : '보빈',
    homeUniversity: '국민대학교',
    showHomeUniversity: false,
    discoverable: false,
    intro: '여행, 카페, 맛집 좋아해요. 같이 돌아다닐 친구를 찾고 있어요.',
    interests: ['여행', '카페', '맛집'],
    style: ['계획형', '주말여행 자주'],
  });


  const activeCommunitySemester = communitySemester || exchangeInfo?.semester || COMMUNITY_ALL_TERMS;
  const favoriteStorageKey = 'gyohwanjeom:favorites:' + (session?.user?.id || 'preview');

  useEffect(() => {
    let active = true;
    setFavoritesForAccount(null);
    AsyncStorage.getItem(favoriteStorageKey).then((saved) => {
      if (!active) return;
      let boards = DEFAULT_FAVORITE_BOARDS;
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) boards = parsed.filter((key) => COMMUNITY_BOARDS.some((item) => item.key === key));
        } catch (e) { console.warn('Could not read favorite boards', e); }
      }
      setFavoriteBoards(boards);
      setFavoritesForAccount(favoriteStorageKey);
    }).catch((e) => {
      console.warn('Favorite board settings could not be loaded', e);
      if (active) setFavoritesForAccount(favoriteStorageKey);
    });
    return () => { active = false; };
  }, [favoriteStorageKey]);

  useEffect(() => {
    if (favoritesForAccount !== favoriteStorageKey) return;
    AsyncStorage.setItem(favoriteStorageKey, JSON.stringify(favoriteBoards))
      .catch((e) => console.warn('Favorite board settings could not be saved', e));
  }, [favoriteBoards, favoritesForAccount, favoriteStorageKey]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setCloudNotice(friendlyError(error));
      setSession(data?.session || null);
      setAuthReady(true);
    }).catch((e) => {
      if (active) { setCloudNotice(friendlyError(e)); setAuthReady(true); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) { setSession(nextSession); setAuthReady(true); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user?.id) return;
    let active = true;
    setCloudLoading(true);
    Promise.all([loadAccount(session.user.id), loadPosts()]).then(([account, remotePosts]) => {
      if (!active) return;
      setProfile(account.profile || {
        onboardingDone: false, nickname: '교환학생', homeUniversity: '', showHomeUniversity: false,
        discoverable: false, intro: '', interests: [], style: [],
      });
      setExchangeInfo(account.exchangeInfo);
      setExchangeInterest(account.exchangeInterest);
      setVerification(account.verification);
      setChecks(account.checks);
      setChecklistEdits(account.checklistEdits);
      setPosts(remotePosts);
      setCloudNotice('');
    }).catch((e) => {
      if (active) setCloudNotice(friendlyError(e));
    }).finally(() => { if (active) setCloudLoading(false); });
    return () => { active = false; };
  }, [session?.user?.id, reloadToken]);

  useEffect(() => {
    if (!supabase || !session?.user?.id || !exchangeInfo) { setPeople([]); return; }
    let active = true;
    loadPeople(exchangeInfo).then((users) => { if (active) setPeople(users); })
      .catch((e) => { if (active) Alert.alert('사람찾기 오류', friendlyError(e)); });
    return () => { active = false; };
  }, [session?.user?.id, exchangeInfo?.universityId, exchangeInfo?.semester, exchangeInfo?.countryCode, reloadToken]);

  useEffect(() => {
    if (!supabase || !session?.user?.id || !exchangeInfo) {
      if (supabase) { setCheckinAnswer(''); setCheckinSummary([]); }
      return;
    }
    let active = true;
    (async () => {
      try {
        const answer = await loadCheckin(exchangeInfo, session.user.id);
        const summary = answer ? await getCheckinSummary(exchangeInfo) : [];
        if (active) { setCheckinAnswer(answer); setCheckinSummary(summary); }
      } catch (e) { if (active) Alert.alert('체크인 오류', friendlyError(e)); }
    })();
    return () => { active = false; };
  }, [session?.user?.id, exchangeInfo?.universityId, exchangeInfo?.semester, exchangeInfo?.city]);

  useEffect(() => {
    if (!supabase || !session?.user?.id) return;
    let active = true;
    setPostsLoading(true);
    loadPosts(exchangeInfo, communityScope, activeCommunitySemester)
      .then((items) => { if (active) setPosts(items); })
      .catch((e) => { if (active) Alert.alert('게시글 불러오기 실패', friendlyError(e)); })
      .finally(() => { if (active) setPostsLoading(false); });
    return () => { active = false; };
  }, [session?.user?.id, communityScope, activeCommunitySemester, exchangeInfo?.universityId, exchangeInfo?.city, exchangeInfo?.semester]);

  // Shared Supabase database: updates propagate between different devices without Expo tunnels.
  // Postgres Changes notifications carry no author identity; re-fetch only the visible feed.
  useEffect(() => {
    if (!supabase || !session?.user?.id) return;
    let active = true;
    let loading = false;
    let dirty = false;
    async function refreshFeed() {
      if (!active) return;
      if (loading) { dirty = true; return; }
      loading = true;
      try {
        do {
          dirty = false;
          const latest = await loadPosts(exchangeInfo, communityScope, activeCommunitySemester);
          if (active) setPosts(latest);
        } while (active && dirty);
      } catch (e) {
        if (active) console.warn('Could not refresh remote community:', friendlyError(e));
      } finally {
        loading = false;
      }
    }
    const subscription = supabase
      .channel('gyohwanjeom-community-' + session.user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, refreshFeed)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, refreshFeed)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') refreshFeed();
      });
    return () => {
      active = false;
      supabase.removeChannel(subscription);
    };
  }, [session?.user?.id, communityScope, activeCommunitySemester, exchangeInfo?.universityId, exchangeInfo?.city, exchangeInfo?.semester]);

  useEffect(() => { refreshMarket(); }, [session?.user?.id, reloadToken]);

  useEffect(() => {
    setChatListingId(selectedChat?.listingId || null);
    if (!supabase || screen !== 'chat' || !selectedChat?.id || selectedChat.listingId) return undefined;
    let active = true;
    loadChatListing(selectedChat.id).then((id) => { if (active) setChatListingId(id); })
      .catch((e) => console.warn('Could not load the item of this chat:', friendlyError(e)));
    return () => { active = false; };
  }, [screen === 'chat', selectedChat?.id]);

  useEffect(() => {
    setRoomIdentity(null);
    if (!supabase || screen !== 'openChatRoom' || !selectedRoom?.id) return undefined;
    let active = true;
    getOpenChatIdentity(selectedRoom.id).then((value) => { if (active) setRoomIdentity(value); })
      .catch((e) => console.warn('Could not load the room name:', friendlyError(e)));
    return () => { active = false; };
  }, [screen === 'openChatRoom', selectedRoom?.id]);

  // ---- chat tab: what was last seen is kept on this device, per account
  useEffect(() => { avatars.clear(); }, [session?.user?.id]);
  const seenStorageKey = session?.user?.id ? 'gyohwanjeom:chatSeen:' + session.user.id : '';
  const openChatKey = screen === 'directChat' && selectedDirect ? 'direct:' + selectedDirect.id
    : screen === 'chat' && selectedChat ? 'market:' + selectedChat.id
      : screen === 'openChatRoom' && selectedRoom ? 'room:' + selectedRoom.id : '';
  chatsRef.current.openKey = openChatKey;
  // What arrived just before leaving a chat was on screen, so the next refresh counts it as read.
  useEffect(() => () => { chatsRef.current.justLeft = openChatKey; }, [openChatKey]);

  useEffect(() => {
    setChatSeen(null); setMyChats([]); setChatsLoaded(false); setChatBanner(null); chatsRef.current.known = null;
    if (!seenStorageKey) return undefined;
    let active = true;
    AsyncStorage.getItem(seenStorageKey).then((saved) => { if (active) setChatSeen(saved ? JSON.parse(saved) : {}); })
      .catch(() => { if (active) setChatSeen({}); });
    return () => { active = false; };
  }, [seenStorageKey]);

  async function refreshMyChats() {
    if (!supabase || !session?.user?.id) return;
    try {
      const items = await loadMyChats(session.user.id);
      const { known, openKey, justLeft } = chatsRef.current;
      chatsRef.current.justLeft = '';
      // Announce only what arrived while the app was open, and never the chat being read.
      const fresh = known && items.find((item) => !item.lastIsMine && item.lastAt && item.lastAt > (known[item.key] || '') && item.key !== openKey && item.key !== justLeft);
      chatsRef.current.known = Object.fromEntries(items.map((item) => [item.key, item.lastAt]));
      if (fresh) setChatBanner(fresh);
      items.filter((item) => item.key === openKey || item.key === justLeft).forEach(markChatSeen);
      setMyChats(items); setChatsError(''); setChatsLoaded(true);
    } catch (e) { setChatsError(friendlyError(e)); setChatsLoaded(true); }
  }

  function markChatSeen(item) {
    if (!seenStorageKey || !item.lastAt) return;
    setChatSeen((prev) => {
      if (!prev || prev[item.key] === item.lastAt) return prev;
      const next = { ...prev, [item.key]: item.lastAt };
      AsyncStorage.setItem(seenStorageKey, JSON.stringify(next)).catch((e) => console.warn('Could not save read chats', e));
      return next;
    });
  }

  useEffect(() => {
    if (!session?.user?.id || profile.onboardingDone === false) return undefined;
    refreshMyChats();
    const timer = setInterval(refreshMyChats, screen === 'chatTab' ? 4000 : 8000);
    return () => clearInterval(timer);
  }, [session?.user?.id, profile.onboardingDone, screen === 'chatTab', openChatKey]);

  useEffect(() => {
    if (!chatBanner) return undefined;
    const timer = setTimeout(() => setChatBanner(null), 5000);
    return () => clearTimeout(timer);
  }, [chatBanner]);

  const isUnread = (item) => Boolean(chatSeen && !item.lastIsMine && item.lastAt && item.lastAt > (chatSeen[item.key] || ''));
  const unreadChats = myChats.filter(isUnread).length;

  function openChatItem(item) {
    setChatBanner(null);
    markChatSeen(item);
    if (item.kind === 'direct') {
      setSelectedDirect({ id: item.id, otherId: item.otherId, otherNickname: item.title, myLabel: item.myLabel, anonymous: item.anonymous });
      setDirectReturn('chatTab'); setScreen('directChat');
    } else if (item.kind === 'market') {
      setSelectedChat({ id: item.id, listingTitle: item.subtitle, otherNickname: item.title });
      setMarketChatReturn('chatTab'); setScreen('chat');
    } else {
      setSelectedRoom({ id: item.id, title: item.title, country: item.country, city: item.city, memberCount: item.memberCount, isMember: true });
      setRoomReturn('chatTab'); setScreen('openChatRoom');
    }
  }

  // The home badge and profile buttons need the friend list; the friends screen reports its own errors.
  useEffect(() => {
    if (!supabase || !session?.user?.id) return;
    let active = true;
    loadFriends().then((items) => { if (active) setFriends(items); })
      .catch((e) => console.warn('Could not load friends:', friendlyError(e)));
    return () => { active = false; };
  }, [session?.user?.id, reloadToken, screen === 'home', screen === 'profile']);

  const goHome = () => setScreen('home');
  const openCommunityBoard = (board = '전체') => {
    setCommunityBoard(board);
    setScreen('community');
  };
  const toggleFavoriteBoard = (board) => {
    if (!COMMUNITY_BOARDS.some((item) => item.key === board)) return;
    setFavoriteBoards((current) => current.includes(board)
      ? current.filter((item) => item !== board)
      : [...current, board]);
  };
  const openCommunityPost = (postId, from = 'community') => {
    setSelectedPostId(postId);
    setPostReturnScreen(from);
    setScreen('postDetail');
  };
  const isVerified = verification?.status === 'verified';
  const askVerify = (from) => { setVerifyReturn(from); setScreen('verify'); };
  const askRegister = (from) => { setRegisterReturn(from); setScreen('register'); };
  const openFaq = (from) => { setFaqReturn(from); setScreen('faq'); };
  const openMarket = () => { refreshMarket(); setScreen('market'); };
  const openRooms = () => { refreshRooms(); setRoomReturn('openChat'); setScreen('openChat'); };

  async function refreshCommunity() {
    if (!supabase) return;
    try { setPosts(await loadPosts(exchangeInfo, communityScope, activeCommunitySemester)); } catch (e) { Alert.alert('새로고침 실패', friendlyError(e)); }
  }

  async function refreshPeople() {
    if (!supabase || !exchangeInfo) return;
    try { setPeople(await loadPeople(exchangeInfo)); } catch (e) { Alert.alert('새로고침 실패', friendlyError(e)); }
  }

  async function refreshCheckin() {
    if (!supabase || !checkinAnswer) return;
    try { setCheckinSummary(await getCheckinSummary(exchangeInfo)); } catch (e) { Alert.alert('새로고침 실패', friendlyError(e)); }
  }

  async function saveExchangeChoice(choice) {
    if (supabase) {
      if (choice.exchangeInfo) await cloudSaveExchange(session.user.id, choice.exchangeInfo);
      else await cloudSaveInterest(session.user.id, choice.exchangeInterest);
    }
    setExchangeInfo(choice.exchangeInfo || null);
    setExchangeInterest(choice.exchangeInterest || null);
  }

  async function submitExchange(choice) {
    await saveExchangeChoice(choice);
    setScreen(registerReturn);
  }

  async function saveProfileInfo(info) {
    if (supabase) await cloudSaveProfile(session.user.id, info);
    setProfile((prev) => ({ ...prev, ...info }));
  }

  async function submitProfile(info) {
    try { await saveProfileInfo(info); }
    catch (e) { Alert.alert('저장 실패', friendlyError(e)); return; }
    Alert.alert('저장 완료', '프로필이 저장됐어요.');
  }

  async function changeAvatar(base64) {
    const { path, url } = await saveAvatar(session.user.id, base64, profile.avatarPath);
    setProfile((prev) => ({ ...prev, avatarPath: path }));
    avatars.setPhoto(session.user.id, url);
  }

  async function clearAvatar() {
    await removeAvatar(session.user.id, profile.avatarPath);
    setProfile((prev) => ({ ...prev, avatarPath: '' }));
    avatars.setPhoto(session.user.id, '');
  }

  // Switches save at once, on top of the saved profile, so half-typed text elsewhere is not saved with them.
  async function saveVisibility(change) {
    try { await saveProfileInfo({ ...profile, ...change }); return true; }
    catch (e) { Alert.alert('저장 실패', friendlyError(e)); return false; }
  }

  async function finishOnboarding(choice) {
    await saveExchangeChoice(choice);
    if (supabase) await cloudCompleteOnboarding(session.user.id);
    setProfile((prev) => ({ ...prev, onboardingDone: true }));
    goHome();
  }

  async function sendUniversityCode(email) {
    if (supabase) await requestUniversityCode(email);
  }

  // Returns the server's result: verified, invalid, expired, too_many, no_code or taken.
  async function checkUniversityCode(email, code) {
    // Preview sends no mail, so it accepts one fixed code.
    const result = supabase ? await confirmUniversityCode(code) : code.trim() === '123456' ? 'verified' : 'invalid';
    if (result === 'verified') setVerification({ status: 'verified', email: email.trim().toLowerCase() });
    return result;
  }

  async function refreshMarket() {
    if (!supabase || !session?.user?.id) return;
    setMarketLoading(true);
    try {
      const [items, area] = await Promise.all([loadListings(), loadMarketArea(session.user.id)]);
      setListings(items); setMarketArea(area); setMarketError('');
    }
    catch (e) { setMarketError(friendlyError(e)); }
    finally { setMarketLoading(false); }
  }

  async function submitListing(listing) {
    if (supabase) {
      const listingId = await cloudCreateListing(listing);
      try {
        await cloudUploadListingPhoto(listingId, session.user.id, listing.photo.base64);
        await publishListing(listingId);
      } catch (error) {
        // A listing without its photo must not stay behind.
        try { await deleteListing(listingId); } catch (cleanupError) { console.warn('Draft cleanup failed:', friendlyError(cleanupError)); }
        throw error;
      }
      await refreshMarket();
    } else {
      const place = exchangeInfo || exchangeInterest || {};
      setListings((prev) => [{
        ...listing,
        photoUrl: listing.photo?.uri || '',
        id: 'preview' + Date.now(), sellerId: 'me', sellerNickname: profile.nickname,
        country: place.country || '', countryCode: place.countryCode || '', city: place.city || '',
        status: 'selling', createdAt: new Date().toISOString(),
      }, ...prev]);
    }
    setScreen('market');
  }

  async function removeListing(listingId) {
    if (supabase) await deleteListing(listingId);
    setListings((prev) => prev.filter((item) => item.id !== listingId));
    setScreen('market');
  }

  async function saveMarketArea(position, label) {
    if (supabase) await verifyMarketArea(position, label);
    setMarketArea(supabase ? await loadMarketArea(session.user.id) : { label, lat: position.lat, lng: position.lng, expired: false });
    setScreen(areaReturn);
  }

  const askArea = (from) => { setAreaReturn(from); setScreen('marketArea'); };

  async function changeListingStatus(listingId, status) {
    if (supabase) await cloudSetListingStatus(listingId, status);
    setListings((prev) => prev.map((item) => item.id === listingId ? { ...item, status } : item));
  }

  async function refreshChats() {
    if (supabase) setChats(await loadChats(session.user.id));
  }

  async function openListingChat(listing) {
    setMarketChatReturn('chats');
    if (supabase) {
      const id = await cloudStartChat(listing.id);
      const latest = await loadChats(session.user.id);
      setChats(latest);
      setSelectedChat(latest.find((item) => item.id === id));
    } else {
      const chat = chats.find((item) => item.listingId === listing.id)
        || { id: 'chat-' + listing.id, listingId: listing.id, listingTitle: listing.title, otherNickname: listing.sellerNickname, role: '구매 문의' };
      if (!chats.includes(chat)) setChats((prev) => [chat, ...prev]);
      setSelectedChat(chat);
    }
    setScreen('chat');
  }

  async function refreshRooms() {
    if (!supabase || !session?.user?.id) return;
    setRoomsLoading(true);
    try { setRooms(await loadOpenChatRooms()); setRoomsError(''); }
    catch (e) { setRoomsError(friendlyError(e)); }
    finally { setRoomsLoading(false); }
  }

  async function submitRoom(room) {
    if (supabase) {
      const id = await createOpenChatRoom(room);
      await setOpenChatIdentity(id, room.anonymous);
      const latest = await loadOpenChatRooms();
      setRooms(latest);
      setSelectedRoom(latest.find((item) => item.id === id));
    } else {
      const place = exchangeInfo || exchangeInterest || {};
      const created = { ...room, id: 'room' + Date.now(), country: place.country || '', countryCode: place.countryCode || '', city: place.city || '', memberCount: 1, isMember: true };
      setRooms((prev) => [created, ...prev]);
      setSelectedRoom(created);
    }
    setScreen('openChatRoom');
  }

  async function enterRoom(room, anonymous) {
    if (supabase) {
      await joinOpenChatRoom(room.id);
      await setOpenChatIdentity(room.id, anonymous);
      await refreshRooms();
    } else {
      setRooms((prev) => prev.map((item) => item.id === room.id ? { ...item, isMember: true, memberCount: item.memberCount + 1 } : item));
    }
    setSelectedRoom({ ...room, isMember: true });
    setScreen('openChatRoom');
  }

  async function leaveRoom(room) {
    if (supabase) {
      await leaveOpenChatRoom(room.id);
      await refreshRooms();
    } else {
      setRooms((prev) => prev.map((item) => item.id === room.id ? { ...item, isMember: false, memberCount: item.memberCount - 1 } : item));
    }
    setScreen(roomReturn);
  }

  async function fetchRoomMessages(roomId) {
    return supabase ? loadOpenChatMessages(roomId, session.user.id) : previewMessages[roomId] || [];
  }

  async function postRoomMessage(roomId, body) {
    if (supabase) await sendOpenChatMessage(roomId, body);
    else setPreviewMessages((prev) => ({ ...prev, [roomId]: [...(prev[roomId] || []), { id: String(Date.now()), senderId: 'me', senderNickname: profile.nickname, body }] }));
  }

  async function reportRoomMessage(message, reason) {
    if (!supabase) return;
    await reportOpenChatMessage(message.id, reason);
  }

  async function blockRoomUser(message) {
    if (!supabase || !session?.user?.id) return;
    if (message.anonymous) { await setOpenChatHandleBlock(selectedRoom.id, message.memberNo, true); return; }
    await blockOpenChatUser(session.user.id, message.senderId, message.senderNickname);
  }

  async function loadRoomBlockList() {
    if (!supabase || !session?.user?.id) return [];
    return loadBlockedOpenChatUsers(session.user.id);
  }

  async function loadRoomAndHandleBlocks() {
    const [named, numbered] = await Promise.all([loadRoomBlockList(), loadOpenChatHandleBlocks(selectedRoom.id)]);
    return [...named, ...numbered];
  }

  async function unblockRoomUser(user) {
    if (!supabase || !session?.user?.id) return;
    if (user.memberNo) { await setOpenChatHandleBlock(selectedRoom.id, user.memberNo, false); return; }
    await unblockOpenChatUser(session.user.id, user.blockedId);
  }

  async function loadDirectBlocks() {
    if (!selectedDirect.anonymous) return loadRoomBlockList();
    return await isDirectBlocked(selectedDirect.id) ? [{ blockedId: selectedDirect.id, nickname: selectedDirect.otherNickname }] : [];
  }

  async function unblockDirect(user) {
    if (selectedDirect.anonymous) await setDirectBlock(selectedDirect.id, false);
    else await unblockRoomUser(user);
  }

  async function refreshFriends() {
    if (!supabase) return;
    const [people_, chats_] = await Promise.all([loadFriends(), loadDirectChats()]);
    setFriends(people_);
    setDirectChats(chats_);
  }

  async function runFriendAction(action) {
    if (!supabase) { Alert.alert('미리보기', '미리보기에서는 친구와 메시지를 쓸 수 없어요.'); return; }
    try { await action(); setFriends(await loadFriends()); }
    catch (e) { Alert.alert('친구 처리 실패', friendlyError(e)); }
  }
  const addFriend = (userId) => runFriendAction(() => requestFriend(userId));
  const answerFriend = (userId, accept) => runFriendAction(() => respondFriend(userId, accept));
  const dropFriend = (userId) => runFriendAction(() => removeFriend(userId));

  async function showDirectChat(id, fallback, from) {
    const chats_ = await loadDirectChats();
    setDirectChats(chats_);
    setSelectedDirect(chats_.find((item) => item.id === id) || { id, ...fallback });
    setDirectReturn(from);
    setScreen('directChat');
  }

  async function openPerson(userId, from, extra = {}) {
    if (!supabase || !userId || userId === session?.user?.id) return;
    try {
      const person = await getPerson(userId);
      if (!person) { Alert.alert('프로필을 볼 수 없어요', '차단했거나 더 이상 볼 수 없는 사용자예요.'); return; }
      setSelectedUser({ ...person, ...extra });
      setProfileReturn(from);
      setScreen('profile');
    } catch (e) { Alert.alert('프로필을 열지 못했어요', friendlyError(e)); }
  }

  function openRoomPerson(message) {
    // Whoever is anonymous, the chat must start from the message so the server can keep the name hidden.
    if (message.anonymous) {
      setSelectedUser({ id: message.senderId, nickname: message.senderNickname, anonymous: true, roomMessageId: message.id, interests: [], style: [] });
      setProfileReturn('openChatRoom');
      setScreen('profile');
      return;
    }
    openPerson(message.personId || message.senderId, 'openChatRoom', roomIdentity?.anonymous ? { roomMessageId: message.id, meAnonymous: true } : {});
  }

  async function messagePerson(user) {
    if (!user.roomMessageId) { await openDirectChat(user, 'profile'); return; }
    try { await showDirectChat(await startRoomDirectChat(user.roomMessageId), { otherNickname: user.nickname, anonymous: true }, 'profile'); }
    catch (e) { Alert.alert('대화를 열지 못했어요', friendlyError(e)); }
  }

  async function switchRoomIdentity() {
    const anonymous = !roomIdentity?.anonymous;
    try {
      const name = await setOpenChatIdentity(selectedRoom.id, anonymous);
      setRoomIdentity({ anonymous, name });
    } catch (e) { Alert.alert('이름을 바꾸지 못했어요', friendlyError(e)); }
  }

  async function openDirectChat(user, from) {
    if (!supabase) { Alert.alert('미리보기', '미리보기에서는 친구와 메시지를 쓸 수 없어요.'); return; }
    try {
      await showDirectChat(await startDirectChat(user.id), { otherId: user.id, otherNickname: user.nickname }, from);
    } catch (e) { Alert.alert('대화를 열지 못했어요', friendlyError(e)); }
  }

  async function fetchDirectMessages(conversationId) {
    const items = await loadDirectMessages(conversationId, session.user.id, selectedDirect?.otherId);
    return items.map((item) => ({ ...item, senderNickname: selectedDirect?.otherNickname }));
  }

  async function blockDirectUser(message) {
    if (selectedDirect.anonymous) { await setDirectBlock(selectedDirect.id, true); return; }
    await blockOpenChatUser(session.user.id, message.senderId, message.senderNickname);
  }

  async function fetchMessages(conversationId) {
    return supabase ? cloudLoadMessages(conversationId) : previewMessages[conversationId] || [];
  }

  async function postMessage(conversationId, body) {
    if (supabase) await cloudSendMessage(conversationId, body);
    else setPreviewMessages((prev) => ({ ...prev, [conversationId]: [...(prev[conversationId] || []), { id: String(Date.now()), senderId: 'me', body }] }));
  }

  async function submitPost(post) {
    if (supabase) {
      try {
        await createPost(post, exchangeInfo);
        setPosts(await loadPosts(exchangeInfo, communityScope, activeCommunitySemester));
      } catch (e) { Alert.alert('글 작성 실패', friendlyError(e)); return; }
    } else {
      setPosts((prev) => [{ ...post, id: 'preview' + Date.now(), likes: 0, comments: [], time: '방금' }, ...prev]);
    }
    setScreen('community');
  }

  async function submitComment(text) {
    if (supabase) {
      try { await createComment(selectedPostId, text); setPosts(await loadPosts(exchangeInfo, communityScope, activeCommunitySemester)); }
      catch (e) { Alert.alert('댓글 작성 실패', friendlyError(e)); throw e; }
    } else {
      setPosts((prev) => prev.map((item) =>
        item.id === selectedPostId ? { ...item, comments: [...item.comments, text] } : item));
    }
  }

  function confirmReport(postId) {
    if (!supabase) return;
    Alert.alert('게시글 신고', '신고 사유를 선택해 주세요.', [
      { text: '취소', style: 'cancel' },
      { text: '스팸·광고', onPress: () => submitReport(postId, 'spam') },
      { text: '괴롭힘·혐오', onPress: () => submitReport(postId, 'harassment') },
      { text: '개인정보 노출', onPress: () => submitReport(postId, 'privacy') },
      { text: '기타', onPress: () => submitReport(postId, 'other') },
    ]);
  }

  async function submitReport(postId, reason) {
    try {
      await cloudReportPost(session.user.id, postId, reason);
      Alert.alert('신고 접수', '신고가 저장됐어요. 운영 검토 체계는 정비 중입니다.');
    } catch (e) {
      const duplicate = e?.code === '23505';
      Alert.alert('신고 처리', duplicate ? '이미 신고한 게시글이에요.' : friendlyError(e));
    }
  }

  async function submitCheckin(text) {
    if (supabase) {
      try {
        await saveCheckin(exchangeInfo, session.user.id, text);
        setCheckinSummary(await getCheckinSummary(exchangeInfo));
      } catch (e) { Alert.alert('체크인 저장 실패', friendlyError(e)); return false; }
    }
    setCheckinAnswer(text);
    return true;
  }

  async function toggleCheck(id) {
    const item = checklist.find((i) => i.id === id);
    if (!item) return;
    const next = !item.done;
    if (supabase) {
      try { await saveCheck(session.user.id, id, next); }
      catch (e) { Alert.alert('저장 실패', friendlyError(e)); return; }
    }
    setChecks((prev) => ({ ...prev, [id]: next }));
  }

  async function addCheck(title, group) {
    const item = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), title, group, hidden: false };
    if (supabase) {
      try { await addChecklistItem(session.user.id, item); }
      catch (e) { Alert.alert('추가 실패', friendlyError(e)); return false; }
    }
    setChecklistEdits((prev) => [...prev, item]);
    return true;
  }

  async function removeCheck(item) {
    if (supabase) {
      try { await (item.custom ? deleteChecklistItem : hideChecklistItem)(session.user.id, item.id); }
      catch (e) { Alert.alert('삭제 실패', friendlyError(e)); return; }
    }
    setChecklistEdits((prev) => {
      const rest = prev.filter((edit) => edit.id !== item.id);
      return item.custom ? rest : [...rest, { id: item.id, hidden: true }];
    });
  }

  async function restoreChecks() {
    if (supabase) {
      try { await restoreChecklistDefaults(session.user.id); }
      catch (e) { Alert.alert('되돌리기 실패', friendlyError(e)); return; }
    }
    setChecklistEdits((prev) => prev.filter((edit) => !edit.hidden));
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert('로그아웃 실패', friendlyError(error));
    else { setPosts([]); setPeople([]); setExchangeInfo(null); setExchangeInterest(null); setVerification(null); setChecks({}); setChecklistEdits([]); setListings([]); setMarketArea(null); setChats([]); setSelectedChat(null); setMyChats([]); setChatBanner(null); setFriends([]); setDirectChats([]); setSelectedDirect(null); setScreen('home'); }
  }


  if (!started) {
    return (
      <SafeAreaView style={styles.introScreen}>
        <StatusBar barStyle={getThemeMode() === 'light' ? 'dark-content' : 'light-content'} />
        <FlyingPlane />
        <View style={styles.introInner}>
          <View style={styles.introContent}>
            <Image source={require('./assets/jeomi.png')} style={styles.introLogo} resizeMode="contain" accessibilityLabel="학사모를 쓰고 캐리어를 끄는 캐릭터 점이" />
            <Text style={styles.brand}>교환점<Text style={styles.brandDot}>.</Text></Text>
            <Text style={styles.tagline}>낯선 곳에서 추억을 교환하다.</Text>
            <Text style={styles.caption}>교환학생의 사람과 정보를 한곳에서 연결해요.</Text>
          </View>
          <TouchableOpacity style={styles.startButton} onPress={() => setStarted(true)}>
            <Text style={styles.startButtonText}>시작하기</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }


  if (!isCloudConfigured && !previewMode) return <SetupScreen onPreview={() => setPreviewMode(true)} />;
  if (isCloudConfigured && !authReady) {
    return <Screen><View style={styles.emptyState}><ActivityIndicator color={COLORS.accentText} /><Text style={styles.emptyBody}>로그인 상태를 확인하는 중...</Text></View></Screen>;
  }
  if (isCloudConfigured && !session) return <AuthScreen />;
  if (isCloudConfigured && cloudLoading) {
    return <Screen><View style={styles.emptyState}><ActivityIndicator color={COLORS.accentText} /><Text style={styles.emptyBody}>내 교환 정보를 불러오는 중...</Text></View></Screen>;
  }
  if (isCloudConfigured && cloudNotice) {
    return <Screen><View style={styles.emptyState}><Text style={styles.emptyTitle}>서버 설정을 확인해 주세요</Text><Text style={styles.emptyBody}>{cloudNotice}</Text><PrimaryButton label="다시 불러오기" onPress={() => { setCloudNotice(''); setReloadToken((v) => v + 1); }} /></View></Screen>;
  }

  if (profile.onboardingDone === false) {
    return <OnboardingFlow profile={profile} exchangeInfo={exchangeInfo} exchangeInterest={exchangeInterest} verification={verification} onSendCode={sendUniversityCode} onCheckCode={checkUniversityCode} onSaveProfile={saveProfileInfo} onFinish={finishOnboarding} />;
  }

  const bannerView = chatBanner ? <ChatBanner item={chatBanner} onOpen={() => openChatItem(chatBanner)} onClose={() => setChatBanner(null)} /> : null;
  const withBanner = (view) => <View style={{ flex: 1 }}>{view}{bannerView}</View>;
  const onChat = () => setScreen('chatTab');

  if (screen === 'register') {
    return <ExchangeRegistrationScreen initialValue={exchangeInfo} initialInterest={exchangeInterest} onCancel={() => setScreen(registerReturn)} onSave={submitExchange} />;
  }
  if (screen === 'verify') {
    return (
      <Screen><TopHeader title="대학 인증" onBack={() => setScreen(verifyReturn)} backLabel="‹ 뒤로" /><ScrollView contentContainerStyle={styles.formContent}>
        <VerificationForm verification={verification} preview={!isCloudConfigured} onSendCode={sendUniversityCode} onCheckCode={checkUniversityCode} onDone={() => setScreen(verifyReturn)} />
      </ScrollView></Screen>
    );
  }
  if (screen === 'openChat') {
    return <OpenChatListScreen rooms={rooms} loading={roomsLoading} error={roomsError} preview={!isCloudConfigured} place={exchangeInfo || exchangeInterest} onRefresh={isCloudConfigured ? refreshRooms : null} onBack={goHome} onCreate={() => setScreen('createOpenChat')} onOpen={(room) => { setSelectedRoom(room); setScreen(room.isMember ? 'openChatRoom' : 'openChatIntro'); }} />;
  }
  if (screen === 'createOpenChat') {
    if (!isVerified) return <VerifyGateScreen title="방 만들기" message="방 목록은 누구나 볼 수 있지만, 만들려면 대학 인증이 필요해요." onBack={() => setScreen('openChat')} onVerify={() => askVerify('createOpenChat')} />;
    return <CreateOpenChatScreen onCancel={() => setScreen('openChat')} onSubmit={submitRoom} />;
  }
  if (screen === 'openChatIntro' && selectedRoom) {
    return <OpenChatIntroScreen room={selectedRoom} verified={isVerified} onVerify={() => askVerify('openChatIntro')} onBack={() => setScreen('openChat')} onEnter={enterRoom} />;
  }
  if (screen === 'openChatRoom' && selectedRoom) {
    return <ChatScreen chat={{ memberChat: true, id: selectedRoom.id, otherNickname: selectedRoom.title, listingTitle: roomPlace(selectedRoom) }} userId={session?.user?.id || 'me'} showSender backLabel="‹ 목록" onLoad={fetchRoomMessages} onSend={postRoomMessage} onPerson={supabase ? openRoomPerson : undefined} note={roomIdentity ? `이 방에서 나는 '${roomIdentity.name}'` : ''} noteAction={roomIdentity ? { label: roomIdentity.anonymous ? '내 프로필로 바꾸기' : '익명으로 바꾸기', onPress: switchRoomIdentity } : null} onBack={() => setScreen(roomReturn)} onLeave={() => leaveRoom(selectedRoom)} onReport={supabase ? reportRoomMessage : undefined} onBlock={supabase ? blockRoomUser : undefined} onLoadBlocked={supabase ? loadRoomAndHandleBlocks : undefined} onUnblock={supabase ? unblockRoomUser : undefined} />;
  }
  if (screen === 'market') {
    return <MarketScreen listings={listings} loading={marketLoading} error={marketError} preview={!isCloudConfigured} place={exchangeInfo || exchangeInterest} area={marketArea} onArea={() => askArea('market')} onRefresh={isCloudConfigured ? refreshMarket : null} onBack={goHome} onWrite={() => setScreen('writeListing')} onChats={() => setScreen('chatTab')} onOpen={(id) => { setSelectedListingId(id); setScreen('listing'); }} />;
  }
  if (screen === 'marketArea') {
    return <MarketAreaScreen area={marketArea} suggestion={exchangeInfo} onBack={() => setScreen(areaReturn === 'writeListing' ? 'market' : areaReturn)} onSave={saveMarketArea} />;
  }
  if (screen === 'writeListing') {
    if (!isVerified) return <VerifyGateScreen title="물건 올리기" message="물건은 누구나 구경할 수 있지만, 올리려면 대학 인증이 필요해요." onBack={() => setScreen('market')} onVerify={() => askVerify('writeListing')} />;
    if (!marketArea || marketArea.expired) return <MarketAreaScreen area={marketArea} suggestion={exchangeInfo} gate onBack={() => setScreen('market')} onSave={async (position, label) => { setAreaReturn('writeListing'); await saveMarketArea(position, label); setScreen('writeListing'); }} />;
    return <WriteListingScreen area={marketArea} onCancel={() => setScreen('market')} onSubmit={submitListing} />;
  }
  if (screen === 'listing') {
    const listing = listings.find((item) => item.id === selectedListingId);
    return <ListingDetailScreen listing={listing} area={marketArea} isMine={listing?.sellerId === (session?.user?.id || 'me')} verification={verification} onBack={() => setScreen('market')} onChat={openListingChat} onSeller={supabase && listing ? () => openPerson(listing.sellerId, 'listing') : undefined} onVerify={() => askVerify('listing')} onChangeStatus={changeListingStatus} onDelete={removeListing} />;
  }
  if (screen === 'chats') {
    return <ChatListScreen chats={chats} onLoad={refreshChats} onBack={() => setScreen('market')} onOpen={(chat) => { setSelectedChat(chat); setMarketChatReturn('chats'); setScreen('chat'); }} />;
  }
  if (screen === 'chat' && selectedChat) {
    const chatListing = listings.find((item) => item.id === chatListingId);
    return <ChatScreen chat={{ ...selectedChat, listingTitle: chatListing ? '' : selectedChat.listingTitle }} listing={chatListing} onListing={() => { setSelectedListingId(chatListing.id); setScreen('listing'); }} quickReplies={['안녕하세요 😊', '관심 있어서 문의드려요.', '아직 구매할 수 있나요?', '어디서 거래하면 될까요?']} userId={session?.user?.id || 'me'} showSender onPerson={supabase ? (message) => openPerson(message.senderId, 'chat') : undefined} onLoad={async (id) => (await fetchMessages(id)).map((item) => ({ ...item, senderNickname: selectedChat.otherNickname }))} onSend={postMessage} onBack={() => setScreen(marketChatReturn)} />;
  }
  if (screen === 'find') {
    return <FindStudentsScreen exchangeInfo={exchangeInfo} onBack={goHome} onRegister={() => askRegister('home')} users={isCloudConfigured ? people : SAMPLE_USERS} preview={!isCloudConfigured} onRefresh={isCloudConfigured ? refreshPeople : null} onSearch={isCloudConfigured ? searchPeople : searchSamplePeople} onOpenProfile={(user) => { setSelectedUser(user); setProfileReturn('find'); setScreen('profile'); }} onChat={onChat} unread={unreadChats} onCommunity={() => setScreen('community')} onMy={() => setScreen('my')} />;
  }
  if (screen === 'profile' && selectedUser) {
    return <StudentProfileScreen user={selectedUser} verified={isVerified} friendStatus={friends.find((item) => item.id === selectedUser.id)?.status} onAddFriend={() => addFriend(selectedUser.id)} onAnswerFriend={(accept) => answerFriend(selectedUser.id, accept)} onRemoveFriend={() => dropFriend(selectedUser.id)} onMessage={() => messagePerson(selectedUser)} onVerify={() => askVerify('profile')} onBack={() => setScreen(profileReturn)} />;
  }
  if (screen === 'chatTab') {
    return <ChatTabScreen chats={myChats} loaded={chatsLoaded || !supabase} error={chatsError} isUnread={isUnread} unread={unreadChats} banner={bannerView} onOpen={openChatItem} onRooms={openRooms} onFriends={() => setScreen('friends')} onHome={goHome} onFind={() => setScreen('find')} onCommunity={() => setScreen('community')} onMy={() => setScreen('my')} />;
  }
  if (screen === 'faq') {
    return <FaqScreen onBack={() => setScreen(faqReturn)} onAsk={() => { setCommunityBoard('질문'); setScreen('writePost'); }} />;
  }
  if (screen === 'friends') {
    return <FriendsScreen friends={friends} chats={directChats} verified={isVerified} onVerify={() => askVerify('friends')} onLoad={refreshFriends} onAnswer={answerFriend} onRemove={dropFriend} onMessage={(user) => openDirectChat(user, 'friends')} onOpenChat={(chat) => { setSelectedDirect(chat); setDirectReturn('friends'); setScreen('directChat'); }} onFind={() => setScreen('find')} onLoadBlocked={supabase ? loadRoomBlockList : undefined} onUnblock={unblockRoomUser} onBack={goHome} />;
  }
  if (screen === 'directChat' && selectedDirect) {
    return <ChatScreen chat={selectedDirect} userId={session?.user?.id || 'me'} backLabel="‹ 뒤로" onLoad={fetchDirectMessages} note={selectedDirect.myLabel ? `상대에게는 '${selectedDirect.myLabel}'(으)로 보여요` : selectedDirect.anonymous ? '상대에게는 내 닉네임이 보여요' : ''} onSend={sendDirectMessage} onBack={() => setScreen(directReturn)} onReport={(message, reason) => reportDirectMessage(message.id, reason)} onBlock={blockDirectUser} onLoadBlocked={loadDirectBlocks} onUnblock={unblockDirect} />;
  }
  if (screen === 'checkinChat' && exchangeInfo && roomKey(exchangeInfo)) {
    const room = roomKey(exchangeInfo);
    return <ChatScreen chat={{ id: room, otherNickname: '익명 대화', listingTitle: exchangeInfo.city + ' · ' + exchangeInfo.semester }} userId={session?.user?.id || 'me'} showSender backLabel="‹ 체크인" onLoad={(id) => loadCheckinMessages(id, session.user.id)} onSend={sendCheckinMessage} onBack={() => setScreen('checkin')} onReport={(message, reason) => reportCheckinMessage(message.id, reason)} onBlock={(message) => setCheckinBlock(room, message.alias, true)} onLoadBlocked={() => loadCheckinBlocks(room)} onUnblock={(user) => setCheckinBlock(room, user.blockedId, false)} />;
  }
  if (screen === 'community') {
    return withBanner(<CommunityScreen onChat={onChat} unread={unreadChats} posts={posts} scope={communityScope} onChangeScope={setCommunityScope} exchangeInfo={exchangeInfo} semester={activeCommunitySemester} onChangeSemester={setCommunitySemester} category={communityBoard} onChangeCategory={setCommunityBoard} favorites={favoriteBoards} onToggleFavorite={toggleFavoriteBoard} loading={postsLoading} onRefresh={isCloudConfigured ? refreshCommunity : null} onHome={goHome} onWrite={() => setScreen('writePost')} onFaq={() => openFaq('community')} onOpen={(id) => openCommunityPost(id)} onMy={() => setScreen('my')} onFind={() => setScreen('find')} />);
  }
  if (screen === 'writePost') {
    if (!isVerified) return <VerifyGateScreen title="글쓰기" message="글은 누구나 읽을 수 있지만, 쓰려면 대학 인증이 필요해요." onBack={() => setScreen('community')} onVerify={() => askVerify('writePost')} />;
    return <WritePostScreen initialCategory={communityBoard} onCancel={() => setScreen('community')} onSubmit={submitPost} />;
  }
  if (screen === 'postDetail') {
    const post = posts.find((item) => item.id === selectedPostId);
    return <PostDetailScreen post={post} verified={isVerified} onVerify={() => askVerify('postDetail')} onBack={() => setScreen(postReturnScreen)} onAddComment={submitComment} onReport={isCloudConfigured && isVerified ? confirmReport : null} />;
  }
  if (screen === 'checkin') {
    return <CheckInScreen verified={isVerified} onVerify={() => askVerify('checkin')} onRegister={() => askRegister('checkin')} exchangeInfo={exchangeInfo} answer={checkinAnswer} onAnswer={submitCheckin} responses={isCloudConfigured ? checkinSummary : CHECKIN_RESPONSES} preview={!isCloudConfigured} onRefresh={isCloudConfigured ? refreshCheckin : null} onChat={() => setScreen('checkinChat')} onBack={goHome} />;
  }
  if (screen === 'checklist') {
    return <ChecklistScreen verified={isVerified} onVerify={() => askVerify('checklist')} items={checklist} hasHidden={checklistEdits.some((edit) => edit.hidden)} onAdd={addCheck} onRemove={removeCheck} onRestore={restoreChecks} onBack={goHome} onToggle={toggleCheck} />;
  }
  if (screen === 'my') {
    return withBanner(<MyScreen onChat={onChat} unread={unreadChats} profile={profile} exchangeInfo={exchangeInfo} exchangeInterest={exchangeInterest} verification={verification} onVerify={() => askVerify('my')} userId={session?.user?.id} onSave={submitProfile} onChangeAvatar={isCloudConfigured ? changeAvatar : null} onClearAvatar={clearAvatar} onSaveVisibility={saveVisibility} onSignOut={isCloudConfigured ? signOut : null} onBack={goHome} onEditExchange={() => askRegister('home')} onFind={() => setScreen('find')} onCommunity={() => setScreen('community')} />);
  }

  return withBanner(
    <HomeScreen
      onChat={onChat}
      unread={unreadChats}
      exchangeInfo={exchangeInfo}
      exchangeInterest={exchangeInterest}
      listings={listings}
      onMarket={openMarket}
      onOpenChat={openRooms}
      onFriends={() => setScreen('friends')}
      onFaq={() => openFaq('home')}
      friendRequests={friends.filter((item) => item.status === 'incoming').length}
      profile={profile}
      onRegister={() => askRegister('home')}
      onFind={() => setScreen('find')}
      onCommunity={() => openCommunityBoard('전체')}
      onFavoriteBoard={openCommunityBoard}
      onToggleFavorite={toggleFavoriteBoard}
      favorites={favoriteBoards}
      onOpenPost={(id) => openCommunityPost(id, 'home')}
      communitySemester={activeCommunitySemester}
      onCheckin={() => setScreen('checkin')}
      onChecklist={() => setScreen('checklist')}
      onMy={() => setScreen('my')}
      posts={posts}
      preview={!isCloudConfigured}
    />
  );
}

function ExchangeRegistrationScreen({ initialValue, initialInterest, onCancel, onSave, onboarding = false }) {
  const initialSemester = parseSemester(initialValue?.semester);
  const initialSchool = initialValue || (initialInterest?.universityId ? initialInterest : null);
  // People come here to register an exchange, so a saved interest must not preselect "아직 미정" again.
  const [mode, setMode] = useState('going');
  const [region, setRegion] = useState(initialInterest?.region || '');
  const [startText, setStartText] = useState(displayDate(initialValue?.startDate));
  const [endText, setEndText] = useState(displayDate(initialValue?.endDate));
  const [coursesText, setCoursesText] = useState((initialValue?.courses || []).join(', '));
  const [courseStatus, setCourseStatus] = useState(initialValue?.courseStatus || 'planned');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [showRequired, setShowRequired] = useState(false);
  const formScrollRef = useRef(null);
  const [year, setYear] = useState(initialSemester.year);
  const [term, setTerm] = useState(initialSemester.term);
  const [schoolQuery, setSchoolQuery] = useState(initialSchool?.universityName || '');
  const [selectedUniversity, setSelectedUniversity] = useState(initialSchool?.universityId ? {
    id: initialSchool.universityId, name: initialSchool.universityName, country: initialSchool.country,
    countryCode: initialSchool.countryCode, city: initialSchool.city, latitude: initialSchool.latitude ?? null, longitude: initialSchool.longitude ?? null,
  } : null);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    const query = schoolQuery.trim();
    if (selectedUniversity && query === selectedUniversity.name) {
      setResults([]); setSearching(false); setSearchError(''); return;
    }
    if (query.length < 2) {
      setResults([]); setSearching(false); setSearchError(''); return;
    }
    let active = true;
    const controller = new AbortController();
    setSearching(true);
    setSearchError('');
    setResults([]);
    const timer = setTimeout(async () => {
      try {
        const found = await searchUniversities(query, controller.signal);
        if (!active) return;
        setResults(found);
        setSearchError(found.length === 0 ? '검색 결과가 없어요. 다른 표기나 영문 이름으로 검색해 보세요.' : '');
      } catch (error) {
        if (!active || error?.name === 'AbortError') return;
        setResults([]);
        setSearchError('검색 연결에 실패했어요. 인터넷을 확인하고 다시 검색해 주세요.');
      } finally {
        if (active) setSearching(false);
      }
    }, 450);
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [schoolQuery, selectedUniversity]);

  const semester = `${year}년 ${term}`;
  const canSave = mode === 'going' ? Boolean(selectedUniversity && year && term) : Boolean(selectedUniversity || region.trim());

  const missingRequired = showRequired && !canSave;

  async function save() {
    if (!canSave) {
      setShowRequired(true);
      formScrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    setSaveError('');
    let choice;
    if (mode === 'going') {
      const startDate = startText.trim() ? toIsoDate(startText) : null;
      const endDate = endText.trim() ? toIsoDate(endText) : null;
      if ((startText.trim() && !startDate) || (endText.trim() && !endDate)) { setSaveError('날짜는 2027.01.20 형식으로 입력해 주세요.'); return; }
      if (startDate && endDate && endDate < startDate) { setSaveError('종료일이 시작일보다 빠를 수 없어요.'); return; }
      choice = { exchangeInfo: { universityId: selectedUniversity.id, universityName: selectedUniversity.name, country: selectedUniversity.country, countryCode: selectedUniversity.countryCode, city: selectedUniversity.city, latitude: selectedUniversity.latitude, longitude: selectedUniversity.longitude, semester, startDate, endDate, courses: splitTags(coursesText), courseStatus } };
    } else {
      choice = { exchangeInterest: { region: region.trim(), universityId: selectedUniversity?.id || '', universityName: selectedUniversity?.name || '', country: selectedUniversity?.country || '', countryCode: selectedUniversity?.countryCode || '', city: selectedUniversity?.city || '' } };
    }
    setSaving(true);
    try {
      // A school carried over from a saved interest has no coordinates, which the nearby filter needs.
      if (choice.exchangeInfo && choice.exchangeInfo.latitude == null) {
        const found = await loadUniversity(choice.exchangeInfo.universityId).catch(() => null);
        if (found) Object.assign(choice.exchangeInfo, { latitude: found.latitude, longitude: found.longitude });
      }
      await onSave(choice);
    }
    catch (e) { setSaveError(friendlyError(e)); setSaving(false); }
  }

  return (
    <Screen>
      <ScrollView ref={formScrollRef} contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
        {onboarding
          ? <StepHeader step={3} onBack={onCancel} title="파견 정보 등록" body="어느 나라, 어느 대학으로 가는지 알려 주세요. 아직 정해지지 않았다면 관심 지역이나 대학을 골라 주세요." />
          : <TopHeader title="파견 정보 등록" onBack={onCancel} backLabel="취소" />}
        <View style={[styles.filterRowWrap, { marginBottom: 14 }]}>
          <ChoiceChip label="파견 예정 · 파견 중" active={mode === 'going'} onPress={() => setMode('going')} />
          <ChoiceChip label="아직 미정" active={mode === 'interest'} onPress={() => setMode('interest')} />
        </View>
        {mode === 'interest' && <Text style={styles.helperText}>여기서는 관심 지역과 대학만 저장돼요. 파견이 정해졌다면 '파견 예정 · 파견 중'을 선택해 주세요.</Text>}
        {mode === 'interest' && <Field label="관심 지역">
          <View style={[styles.filterRowWrap, { marginTop: 0, marginBottom: 10 }]}>{INTEREST_REGIONS.map((item) => <ChoiceChip key={item} label={item} active={region === item} onPress={() => setRegion(item)} />)}</View>
          <TextInput style={[styles.input, missingRequired && styles.inputRequired]} value={region} onChangeText={setRegion} placeholder="직접 입력 (예: 덴마크, 코펜하겐)" placeholderTextColor={COLORS.placeholder} />
          {missingRequired && <Text style={[styles.inlineError, { marginBottom: 14 }]}>필수 입력이에요. 관심 지역을 선택하거나 입력해 주세요.</Text>}
        </Field>}
        <View style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>{mode === 'going' ? '파견 대학 (나라는 대학에서 자동으로 채워져요)' : '관심 대학 (선택)'}</Text>
          <TextInput style={[styles.input, missingRequired && mode === 'going' && styles.inputRequired]} value={schoolQuery} onChangeText={(text) => { setSchoolQuery(text); if (!selectedUniversity || text !== selectedUniversity.name) setSelectedUniversity(null); }} placeholder="예: 코펜하겐대학교 / University of Copenhagen" placeholderTextColor={COLORS.placeholder} autoCapitalize="none" autoCorrect={false} />
          {missingRequired && mode === 'going' && <Text style={styles.inlineError}>필수 입력이에요. 파견 대학을 검색해서 선택해 주세요.</Text>}
          {searching && <View style={styles.searchStatusRow}><ActivityIndicator size="small" color={COLORS.accentText} /><Text style={styles.searchStatusText}>전 세계 대학 검색 중...</Text></View>}
          {!!searchError && <Text style={styles.searchError}>{searchError}</Text>}
          {results.length > 0 && <View style={styles.searchResultsBox}>{results.map((item) => (
            <TouchableOpacity key={item.id} style={styles.searchResultItem} onPress={() => { setSelectedUniversity(item); setSchoolQuery(item.name); setResults([]); }}>
              <Text style={styles.searchResultName}>{item.koreanLabel || item.name}</Text>
              {!!item.koreanLabel && item.koreanLabel !== item.name && <Text style={styles.searchResultLocation}>{item.name}</Text>}
              <Text style={styles.searchResultLocation}>{[item.city, item.country].filter(Boolean).join(', ')}</Text>
            </TouchableOpacity>
          ))}</View>}
          {selectedUniversity && <View style={styles.selectedSchoolCard}>
            <Text style={styles.selectedSchoolLabel}>선택된 대학</Text>
            <Text style={styles.selectedSchoolName}>{selectedUniversity.name}</Text>
            <Text style={styles.selectedSchoolLocation}>{[selectedUniversity.city, selectedUniversity.country].filter(Boolean).join(' · ')}</Text>
            <Text style={styles.selectedSchoolId}>ROR ID · {selectedUniversity.id}</Text>
          </View>}
        </View>
        {mode === 'going' && <><View style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>파견 학기</Text>
          <Text style={styles.helperText}>연도와 학기를 각각 위아래로 돌리거나 눌러서 선택하세요.</Text>
          <View style={styles.wheelRow}>
            <WheelPicker items={YEARS} value={year} onChange={setYear} formatItem={(item) => `${item}년`} />
            <WheelPicker items={TERMS} value={term} onChange={setTerm} formatItem={(item) => item} />
          </View>
          <Text style={styles.semesterPreview}>선택: {semester}</Text>
        </View>
        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}><Field label="시작일 (선택)"><TextInput style={styles.input} value={startText} onChangeText={setStartText} placeholder="2027.01.20" placeholderTextColor={COLORS.placeholder} /></Field></View>
          <View style={{ flex: 1 }}><Field label="종료일 (선택)"><TextInput style={styles.input} value={endText} onChangeText={setEndText} placeholder="2027.06.30" placeholderTextColor={COLORS.placeholder} /></Field></View>
        </View>
        <Field label="수강 과목 (쉼표로 구분, 선택)"><TextInput style={styles.textAreaSmall} multiline value={coursesText} onChangeText={setCoursesText} placeholder="예: Danish Culture, Marketing" placeholderTextColor={COLORS.placeholder} /></Field>
        <View style={[styles.filterRowWrap, { marginTop: 12 }]}>
          {Object.entries(COURSE_STATUS).map(([key, label]) => <ChoiceChip key={key} label={label} active={courseStatus === key} onPress={() => setCourseStatus(key)} />)}
        </View></>}
        {!!saveError && <Text style={styles.inlineError}>{saveError}</Text>}
        <PrimaryButton disabled={saving} dimmed={!canSave} label={saving ? '저장하는 중...' : onboarding ? '완료하고 시작하기' : mode === 'going' ? '파견 정보 저장하기' : '관심 지역 저장하기'} onPress={save} />
      </ScrollView>
    </Screen>
  );
}

function WheelPicker({ items, value, onChange, formatItem }) {
  const scrollRef = useRef(null);
  const currentIndex = Math.max(0, items.findIndex((item) => item === value));
  useEffect(() => { requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: currentIndex * WHEEL_ITEM_HEIGHT, animated: false })); }, []);
  const settleTimer = useRef(null);
  useEffect(() => () => clearTimeout(settleTimer.current), []);
  const select = (index) => {
    clearTimeout(settleTimer.current);
    onChange(items[index]);
    // On the web an animated scroll could pause halfway and be taken for a choice, so it jumps instead.
    scrollRef.current?.scrollTo({ y: index * WHEEL_ITEM_HEIGHT, animated: Platform.OS !== 'web' });
  };
  const settle = (offset) => select(Math.max(0, Math.min(items.length - 1, Math.round(offset / WHEEL_ITEM_HEIGHT))));
  const handleEnd = (event) => settle(event.nativeEvent.contentOffset.y);
  // Browsers never report that scrolling ended, so the web picks the value once the wheel stops moving.
  const handleScroll = (event) => {
    if (Platform.OS !== 'web') return;
    const offset = event.nativeEvent.contentOffset.y;
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => settle(offset), 150);
  };
  return (
    <View style={styles.wheelContainer}>
      <View pointerEvents="none" style={styles.wheelHighlight} />
      <ScrollView ref={scrollRef} style={styles.wheel} contentContainerStyle={styles.wheelContent} showsVerticalScrollIndicator={false} snapToInterval={WHEEL_ITEM_HEIGHT} decelerationRate="fast" nestedScrollEnabled scrollEventThrottle={16} onScroll={handleScroll} onMomentumScrollEnd={handleEnd} onScrollEndDrag={handleEnd}>
        {items.map((item, index) => <TouchableOpacity key={String(item)} accessibilityRole="button" accessibilityState={{ selected: item === value }} style={styles.wheelItem} onPress={() => select(index)}><Text style={[styles.wheelText, item === value && styles.wheelTextSelected]}>{formatItem(item)}</Text></TouchableOpacity>)}
      </ScrollView>
    </View>
  );
}

const searchSamplePeople = async (query) => SAMPLE_USERS.filter((user) => user.nickname.includes(query));

function FindStudentsScreen({ exchangeInfo, users, preview, onRefresh, onSearch, onBack, onRegister, onOpenProfile, onChat, unread, onCommunity, onMy }) {
  const [filter, setFilter] = useState('same');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const wanted = query.trim();

  useEffect(() => {
    setFound([]);
    setSearchError('');
    setSearching(Boolean(wanted));
    if (!wanted) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      onSearch(wanted)
        .then((items) => { if (active) setFound(items); })
        .catch((e) => { if (active) setSearchError(friendlyError(e)); })
        .finally(() => { if (active) setSearching(false); });
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [wanted]);

  const searchBox = (
    <View style={styles.nameSearch}>
      <TextInput style={styles.input} value={query} maxLength={32} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} placeholder="닉네임으로 찾기" placeholderTextColor={COLORS.placeholder} />
      {!!query && <TouchableOpacity accessibilityRole="button" accessibilityLabel="검색어 지우기" style={styles.nameSearchClear} onPress={() => setQuery('')}><Text style={styles.moreText}>지우기</Text></TouchableOpacity>}
    </View>
  );
  if (wanted) return (
    <Screen><TopHeader title="교환학생 찾기" onBack={onBack} /><ScrollView contentContainerStyle={styles.findContent} keyboardShouldPersistTaps="handled">
      {searchBox}
      {searching && <ActivityIndicator color={COLORS.accentText} style={{ marginVertical: 16 }} />}
      {!!searchError && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>검색하지 못했어요</Text><Text style={styles.noticeBody}>{searchError}</Text></View>}
      {!searching && !searchError && <Text style={styles.resultCount}>{found.length}명 찾았어요</Text>}
      {found.map((user) => <StudentCard key={user.id} user={user} reason={exchangeInfo && user.semester === exchangeInfo.semester && user.countryCode === exchangeInfo.countryCode ? getMatchReason(user, exchangeInfo) : ''} onPress={() => onOpenProfile(user)} />)}
      {!searching && !searchError && found.length === 0 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>그 이름을 가진 사람이 없어요</Text><Text style={styles.noticeBody}>닉네임을 정확히 쓰면 누구든 찾을 수 있어요. 일부만 쓰면 프로필을 공개한 사람만 나와요.</Text></View>}
    </ScrollView><BottomNav active="find" onChat={onChat} unread={unread} onHome={onBack} onFind={() => {}} onCommunity={onCommunity} onMy={onMy} /></Screen>
  );
  if (!exchangeInfo) return <Screen><TopHeader title="교환학생 찾기" onBack={onBack} /><ScrollView contentContainerStyle={styles.findContent} keyboardShouldPersistTaps="handled">{searchBox}<Text style={styles.emptyTitle}>먼저 파견 정보를 등록해 주세요</Text><Text style={styles.emptyBody}>대학과 학기를 등록하면 같은 파견지의 사람부터 주변 교환학생까지 찾을 수 있어요. 닉네임 검색은 지금도 할 수 있어요.</Text><PrimaryButton label="파견 정보 등록하기" onPress={onRegister} /></ScrollView><BottomNav active="find" onChat={onChat} unread={unread} onHome={onBack} onFind={() => {}} onCommunity={onCommunity} onMy={onMy} /></Screen>;

  const members = users.filter((user) =>
    user.semester === exchangeInfo.semester &&
    (user.countryCode ? user.countryCode === exchangeInfo.countryCode : user.country === exchangeInfo.country));
  const enriched = members.map((user) => ({
    ...user,
    distanceKm: preview && exchangeInfo.city === 'Copenhagen'
      ? user.distanceKm
      : distanceKm(exchangeInfo.latitude, exchangeInfo.longitude, user.latitude, user.longitude),
  }));
  const groups = {
    same: enriched.filter((user) => user.universityId === exchangeInfo.universityId),
    city: enriched.filter((user) => user.city?.trim().toLowerCase() === exchangeInfo.city?.trim().toLowerCase()),
    nearby: enriched.filter((user) => user.distanceKm != null && user.distanceKm <= 30),
    country: enriched,
  };
  const visibleUsers = groups[filter];
  const tabs = [
    ['same', '같은 대학 ' + groups.same.length],
    ['city', '같은 도시 ' + groups.city.length],
    ['nearby', '내 주변 ' + groups.nearby.length],
    ['country', '같은 국가 ' + groups.country.length],
  ];

  return (
    <Screen>
      <TopHeader title="교환학생 찾기" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.findContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {searchBox}
        <View style={styles.matchSummary}><Text style={styles.matchSummaryTitle}>{exchangeInfo.universityName}</Text><Text style={styles.matchSummaryMeta}>{exchangeInfo.city} · {exchangeInfo.semester}</Text></View>
        {preview && <Text style={styles.prototypeNote}>미리보기: 아래 프로필은 실제 가입자가 아닌 예시예요.</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {tabs.map(([key, label]) => <TouchableOpacity key={key} style={[styles.filterChip, filter === key && styles.filterChipActive]} onPress={() => setFilter(key)}>
            <Text style={[styles.filterChipText, filter === key && styles.filterChipTextActive]}>{label}</Text>
          </TouchableOpacity>)}
        </ScrollView>
        {groups.same.length < 3 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>같은 학교 사람을 더 찾아볼까요?</Text><Text style={styles.noticeBody}>도시·근처 대학·같은 국가로 범위를 넓혀 보세요.</Text></View>}
        {filter === 'nearby' && exchangeInfo.latitude == null && !preview &&
          <View style={styles.noticeBox}><Text style={styles.noticeTitle}>거리 정보를 계산할 수 없어요</Text><Text style={styles.noticeBody}>파견 정보에서 대학을 다시 검색·선택하면 대학 좌표가 저장돼요. 휴대폰 위치는 사용하지 않아요.</Text></View>}
        <View style={styles.sectionRow}><Text style={styles.resultCount}>{visibleUsers.length}명 찾았어요</Text>{onRefresh && <TouchableOpacity onPress={onRefresh}><Text style={styles.moreText}>새로고침</Text></TouchableOpacity>}</View>
        {visibleUsers.map((user) => <StudentCard key={user.id} user={user} reason={getMatchReason(user, exchangeInfo)} onPress={() => onOpenProfile(user)} />)}
        {visibleUsers.length === 0 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>아직 조건에 맞는 사람이 없어요</Text><Text style={styles.noticeBody}>다른 범위로 검색해 보세요. 실제 사용자가 가입하면 이 목록에 나타나요.</Text></View>}
        <Text style={styles.prototypeNote}>사람찾기는 사용자가 공개를 허용한 정보만 보여줘요. 익명 게시글 작성자는 공개되지 않습니다.</Text>
      </ScrollView>
      <BottomNav active="find" onChat={onChat} unread={unread} onHome={onBack} onFind={() => {}} onCommunity={onCommunity} onMy={onMy} />
    </Screen>
  );
}

function StudentCard({ user, reason, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.8} style={styles.studentCard} onPress={onPress}>
      <View style={{ marginRight: 12 }}><Avatar userId={user.isPublic === false ? null : user.id} name={user.nickname} size={52} /></View>
      <View style={styles.studentInfo}>
        <View style={styles.inlineRow}><Text style={styles.studentName}>{user.nickname}</Text>{!!reason && <Text style={styles.reasonBadge}>{reason}</Text>}</View>
        {user.showHomeUniversity && <Text style={styles.homeUniversity}>한국 대학 · {user.homeUniversity}</Text>}
        <Text style={styles.studentIntro}>{user.intro}</Text>
        <View style={styles.miniInterestWrap}>{user.interests.slice(0, 3).map((item) => <Text key={item} style={styles.miniInterest}>#{item}</Text>)}</View>
        <Text style={styles.studentMeta}>{[user.universityName, user.city, user.semester].filter(Boolean).join(' · ') || (user.isPublic === false ? '프로필 비공개 · 눌러서 친구추가' : '파견 정보 없음')}</Text>
      </View>
      <Text style={styles.studentArrow}>›</Text>
    </TouchableOpacity>
  );
}

function StudentProfileScreen({ user, verified, friendStatus, onAddFriend, onAnswerFriend, onRemoveFriend, onMessage, onVerify, onBack }) {
  const [busy, setBusy] = useState(false);
  async function run(action) {
    if (busy) return;
    setBusy(true);
    try { await action(); } finally { setBusy(false); }
  }
  const hidden = user.anonymous || user.isPublic === false;
  const canBefriend = !user.anonymous && !user.meAnonymous;
  // Found by an exact name only: a private person can be messaged once they accept.
  const canMessage = !(user.fromSearch && user.isPublic === false && friendStatus !== 'friend');
  const friendAction = {
    friend: { label: '친구 끊기', run: () => Alert.alert('친구 끊기', `${user.nickname}님과 친구를 끊을까요?`, [{ text: '취소', style: 'cancel' }, { text: '친구 끊기', style: 'destructive', onPress: () => run(onRemoveFriend) }]) },
    incoming: { label: '친구 요청 수락', run: () => run(() => onAnswerFriend(true)) },
    sent: { label: '요청 취소', run: () => run(onRemoveFriend) },
  }[friendStatus] || { label: '친구추가', run: () => run(onAddFriend) };
  return (
    <Screen>
      <TopHeader title="프로필" onBack={onBack} backLabel="‹ 뒤로" />
      <ScrollView contentContainerStyle={styles.profileContent} showsVerticalScrollIndicator={false}>
        <View style={styles.profileHero}>
          <View style={{ marginBottom: 12 }}><Avatar userId={user.anonymous ? null : user.id} name={user.nickname} size={96} /></View>
          <Text style={styles.profileName}>{user.nickname}</Text>
          <Text style={styles.profilePrivacy}>{user.anonymous ? '이 방에서만 쓰는 익명 이름' : user.isPublic === false ? '비공개 프로필' : '사람찾기용 공개 프로필'}</Text>
          {!!user.intro && <Text style={styles.profileIntro}>{user.intro}</Text>}
        </View>
        {user.anonymous && <View style={styles.privacyNotice}><Text style={styles.privacyNoticeTitle}>누구인지 알 수 없어요</Text><Text style={styles.privacyNoticeBody}>1:1 채팅을 해도 이 사람의 닉네임과 프로필은 공개되지 않아요.</Text></View>}
        {user.isPublic === false && <View style={styles.privacyNotice}><Text style={styles.privacyNoticeTitle}>프로필을 공개하지 않은 사용자예요</Text><Text style={styles.privacyNoticeBody}>{canMessage ? '닉네임만 보이고, 1:1 채팅은 할 수 있어요.' : '닉네임만 보여요. 친구 요청을 수락하면 1:1 채팅을 할 수 있어요.'}</Text></View>}
        {user.meAnonymous && <View style={styles.privacyNotice}><Text style={styles.privacyNoticeTitle}>나는 익명으로 보여요</Text><Text style={styles.privacyNoticeBody}>이 방에서 익명이라, 1:1 채팅에서도 상대에게 익명 이름으로 보여요.</Text></View>}
        {!hidden && <><ProfileSection title="관심사"><TagList items={user.interests} filled /></ProfileSection>
        <ProfileSection title="여행 · 교환생활 스타일"><TagList items={user.style} /></ProfileSection>
        <ProfileSection title="교환 정보">
          <ProfileRow label="파견 대학" value={user.universityName || '미정'} />
          <ProfileRow label="파견 지역" value={[user.city, user.country].filter(Boolean).join(', ') || '미정'} />
          <ProfileRow label="파견 학기" value={user.semester || '미정'} />
          {user.showHomeUniversity && <ProfileRow label="한국 대학" value={user.homeUniversity} />}
        </ProfileSection>
        <View style={styles.privacyNotice}><Text style={styles.privacyNoticeTitle}>커뮤니티에서는 공개 프로필이 표시되지 않아요</Text><Text style={styles.privacyNoticeBody}>일반 이용자에게는 게시글 작성자와 이 프로필의 연결 정보가 제공되지 않아요.</Text></View></>}
        {!verified && <VerifyNotice message="프로필은 누구나 볼 수 있지만, 친구추가와 메시지는 대학 인증 후에 할 수 있어요." onVerify={onVerify} />}
        {verified && <View style={styles.profileActionRow}>
          {canBefriend && <TouchableOpacity disabled={busy} style={styles.profileActionButton} onPress={friendAction.run}><Text style={styles.profileActionText}>{friendAction.label}</Text></TouchableOpacity>}
          {canMessage && <TouchableOpacity disabled={busy} style={styles.profileMessageButton} onPress={() => run(onMessage)}><Text style={styles.profileMessageButtonText}>1:1 채팅</Text></TouchableOpacity>}
        </View>}
      </ScrollView>
    </Screen>
  );
}

function FriendsScreen({ friends, chats, verified, onVerify, onLoad, onAnswer, onRemove, onMessage, onOpenChat, onFind, onLoadBlocked, onUnblock, onBack }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState([]);

  async function refresh() {
    try {
      await onLoad();
      if (onLoadBlocked) setBlocked(await onLoadBlocked());
      setError('');
    } catch (e) { setError(friendlyError(e)); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => clearInterval(timer);
  }, []);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    try { await action(); await refresh(); }
    catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }
  const confirmRemove = (user) => Alert.alert('친구 끊기', `${user.nickname}님과 친구를 끊을까요?`, [
    { text: '취소', style: 'cancel' },
    { text: '친구 끊기', style: 'destructive', onPress: () => run(() => onRemove(user.id)) },
  ]);
  const of = (status) => friends.filter((item) => item.status === status);
  const incoming = of('incoming'), accepted = of('friend'), sent = of('sent');
  const row = (user, actions) => (
    <View key={user.id} style={styles.communityPost}>
      <View style={styles.inlineRow}><Avatar userId={user.status === 'friend' ? user.id : null} name={user.nickname} size={40} /><Text style={styles.postTitle}>{user.nickname}</Text></View>
      <Text style={styles.postMeta}>{[user.universityName, user.city].filter(Boolean).join(' · ') || (user.status === 'friend' ? '파견 정보 없음' : '친구가 되면 파견 정보가 보여요')}</Text>
      <View style={styles.filterRowWrap}>{actions.map(([label, onPress, active]) => <ChoiceChip key={label} label={label} active={active} onPress={onPress} />)}</View>
    </View>
  );
  return (
    <Screen><TopHeader title="친구 · 메시지" onBack={onBack} /><ScrollView contentContainerStyle={styles.postDetailContent}>
      {!verified && <VerifyNotice message="친구추가와 메시지는 대학 인증 후에 할 수 있어요." onVerify={onVerify} />}
      {!!error && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>불러오지 못했어요</Text><Text style={styles.noticeBody}>{error}</Text></View>}
      {loading && <ActivityIndicator color={COLORS.accentText} style={{ marginBottom: 16 }} />}
      {incoming.length > 0 && <><Text style={styles.sectionTitle}>받은 친구 요청 {incoming.length}</Text>{incoming.map((user) => row(user, [['수락', () => run(() => onAnswer(user.id, true)), true], ['거절', () => run(() => onAnswer(user.id, false)), false]]))}</>}
      <Text style={[styles.sectionTitle, { marginTop: 10 }]}>대화 {chats.length}</Text>
      {!loading && chats.length === 0 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>아직 대화가 없어요</Text><Text style={styles.noticeBody}>교환학생 찾기에서 마음이 맞는 사람에게 메시지를 보내 보세요.</Text></View>}
      {chats.map((chat) => <TouchableOpacity key={chat.id} style={styles.communityPost} onPress={() => onOpenChat(chat)}>
        <View style={styles.inlineRow}><Text style={styles.postTitle}>{chat.otherNickname}</Text>{!!chat.myLabel && <Text style={styles.reasonBadge}>나는 익명</Text>}<Text style={styles.postTime}>{chat.time}</Text></View>
        <Text numberOfLines={1} style={styles.postMeta}>{chat.lastBody || '아직 메시지가 없어요'}</Text>
      </TouchableOpacity>)}
      <Text style={[styles.sectionTitle, { marginTop: 10 }]}>친구 {accepted.length}</Text>
      {!loading && accepted.length === 0 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>아직 친구가 없어요</Text><Text style={styles.noticeBody}>교환학생 찾기에서 친구를 추가해 보세요.</Text></View>}
      {accepted.map((user) => row(user, [['메시지', () => onMessage(user), true], ['친구 끊기', () => confirmRemove(user), false]]))}
      {sent.length > 0 && <><Text style={[styles.sectionTitle, { marginTop: 10 }]}>보낸 요청 {sent.length}</Text>{sent.map((user) => row(user, [['요청 취소', () => run(() => onRemove(user.id)), false]]))}</>}
      {blocked.length > 0 && <><Text style={[styles.sectionTitle, { marginTop: 10 }]}>차단한 사람 {blocked.length}</Text>{blocked.map((user) => <View key={user.blockedId} style={styles.communityPost}><Text style={styles.postTitle}>{user.nickname || '차단한 사용자'}</Text><View style={styles.filterRowWrap}><ChoiceChip label="차단 해제" onPress={() => run(() => onUnblock(user))} /></View></View>)}</>}
      <SecondaryButton label="교환학생 찾기" onPress={onFind} />
    </ScrollView></Screen>
  );
}

function chatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso), now = new Date();
  return date.toDateString() === now.toDateString()
    ? date.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
}

const CHAT_KINDS = { direct: '1:1', market: '중고거래', room: '단톡방' };
const chatPreview = (item) => {
  if (!item.lastBody) return '아직 메시지가 없어요';
  if (item.lastIsMine) return '나: ' + item.lastBody;
  return item.kind === 'room' && item.subtitle ? item.subtitle + ': ' + item.lastBody : item.lastBody;
};

function ChatTabScreen({ chats, loaded, error, isUnread, unread, banner, onOpen, onRooms, onFriends, onHome, onFind, onCommunity, onMy }) {
  const [kind, setKind] = useState('all');
  const visible = chats.filter((item) => kind === 'all' || item.kind === kind);
  return (
    <Screen>
      <View style={styles.communityHeader}>
        <View><Text style={styles.miniBrand}>교환점<Text style={styles.brandDot}>.</Text></Text><Text style={styles.pageTitle}>채팅</Text></View>
        <TouchableOpacity accessibilityRole="button" style={styles.writeButton} onPress={onRooms}><Text style={styles.writeButtonText}>단톡방 찾기</Text></TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.chatTabContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.filterRowWrap, { marginTop: 0, marginBottom: 12 }]}>
          <ChoiceChip label="전체" active={kind === 'all'} onPress={() => setKind('all')} />
          {Object.entries(CHAT_KINDS).map(([key, label]) => <ChoiceChip key={key} label={label} active={kind === key} onPress={() => setKind(key)} />)}
        </View>
        {!!error && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>채팅을 불러오지 못했어요</Text><Text style={styles.noticeBody}>{error}</Text></View>}
        {!loaded && <ActivityIndicator color={COLORS.accentText} style={{ marginTop: 20 }} />}
        {loaded && !error && visible.length === 0 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>아직 채팅이 없어요</Text><Text style={styles.noticeBody}>교환학생 찾기에서 말을 걸거나 단톡방에 들어가 보세요.</Text></View>}
        {visible.map((item) => {
          const fresh = isUnread(item);
          return (
            <TouchableOpacity key={item.key} accessibilityRole="button" style={styles.chatRow} onPress={() => onOpen(item)}>
              <Avatar userId={item.kind === 'room' || item.anonymous ? null : item.otherId} name={item.title} room={item.kind === 'room'} />
              <View style={styles.chatRowBody}>
                <View style={styles.chatRowTop}>
                  <Text numberOfLines={1} style={styles.chatRowTitle}>{item.title}</Text>
                  {item.kind === 'room' && <Text style={styles.chatRowCount}>{item.memberCount}</Text>}
                  {item.kind === 'market' && <Text numberOfLines={1} style={styles.chatRowTag}>{item.subtitle}</Text>}
                  {(Boolean(item.myLabel) || (item.kind === 'room' && item.anonymous)) && <Text style={styles.reasonBadge}>나는 익명</Text>}
                </View>
                <Text numberOfLines={1} style={[styles.chatRowPreview, fresh && styles.chatRowPreviewFresh]}>{chatPreview(item)}</Text>
              </View>
              <View style={styles.chatRowSide}><Text style={styles.chatRowTime}>{chatTime(item.lastAt)}</Text>{fresh && <View style={styles.chatDot} />}</View>
            </TouchableOpacity>
          );
        })}
        <SecondaryButton label="친구 · 받은 요청 보기" onPress={onFriends} />
      </ScrollView>
      <BottomNav active="chat" unread={unread} onChat={() => {}} onHome={onHome} onFind={onFind} onCommunity={onCommunity} onMy={onMy} />
      {banner}
    </Screen>
  );
}

function ChatBanner({ item, onOpen, onClose }) {
  return (
    <SafeAreaView pointerEvents="box-none" style={styles.chatBannerWrap}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${item.title} 새 메시지 열기`} activeOpacity={0.9} style={styles.chatBanner} onPress={onOpen}>
        <View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.chatRowTitle}>{item.title}</Text><Text numberOfLines={1} style={styles.chatRowPreviewFresh}>{chatPreview(item)}</Text></View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="알림 닫기" onPress={onClose} style={{ padding: 6 }}><Text style={styles.moreText}>닫기</Text></TouchableOpacity>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

function FaqScreen({ onBack, onAsk }) {
  const [openId, setOpenId] = useState(null);
  return (
    <Screen><TopHeader title="자주 묻는 질문" onBack={onBack} backLabel="‹ 뒤로" /><ScrollView contentContainerStyle={styles.postDetailContent}>
      <Text style={styles.helperText}>나라와 학교마다 다르고 바뀔 수 있어요. 중요한 내용은 대사관이나 학교의 공식 안내를 꼭 확인하세요.</Text>
      {FAQ.map((item) => {
        const open = item.id === openId;
        return (
          <View key={item.id} style={styles.faqItem}>
            <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.faqQuestionRow} onPress={() => setOpenId(open ? null : item.id)}>
              <Text style={styles.faqQuestion}>{item.question}</Text><Text style={styles.moreText}>{open ? '접기' : '보기'}</Text>
            </TouchableOpacity>
            {open && <Text style={styles.faqAnswer}>{item.answer}</Text>}
          </View>
        );
      })}
      <SecondaryButton label="찾는 답이 없으면 질문 올리기" onPress={onAsk} />
    </ScrollView></Screen>
  );
}

function CommunityScreen({
  posts, scope, onChangeScope, exchangeInfo, semester, onChangeSemester,
  loading, onRefresh, onHome, onWrite, onFaq, onOpen, onMy, onFind, onChat, unread,
  category, onChangeCategory, favorites, onToggleFavorite,
}) {
  const [sortBy, setSortBy] = useState('new');
  const visible = category === '전체' ? posts : posts.filter((post) => post.category === category);
  const ordered = sortBy === 'replies'
    ? [...visible].sort((a, b) => (b.comments?.length || 0) - (a.comments?.length || 0))
    : visible;

  return (
    <Screen>
      <View style={styles.communityHeader}>
        <View><Text style={styles.miniBrand}>교환점<Text style={styles.brandDot}>.</Text></Text><Text style={styles.pageTitle}>게시판</Text></View>
        <TouchableOpacity accessibilityRole="button" style={styles.writeButton} onPress={onWrite}>
          <Text style={styles.writeButtonText}>＋ 글쓰기</Text>
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.communityContent} showsVerticalScrollIndicator={false}>
        <CommunityScopeSelector
          scope={scope} onScopeChange={onChangeScope}
          exchangeInfo={exchangeInfo} semester={semester} onSemesterChange={onChangeSemester}
        />
        <FavoriteBoardSection favorites={favorites} onToggle={onToggleFavorite} onOpen={onChangeCategory} />
        <TouchableOpacity accessibilityRole="button" style={styles.faqLink} onPress={onFaq}>
          <Text style={styles.faqLinkText}>자주 묻는 질문 FAQ</Text><Text style={styles.moreText}>보기 ›</Text>
        </TouchableOpacity>
        <View style={styles.boardBrowseHeader}>
          <Text style={styles.communityBrowseTitle}>게시판 둘러보기</Text>
          {onRefresh && <TouchableOpacity accessibilityRole="button" onPress={onRefresh}><Text style={styles.moreText}>↻ 새로고침</Text></TouchableOpacity>}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {['전체', ...COMMUNITY_BOARDS.map((board) => board.key)].map((item) => (
            <TouchableOpacity key={item} accessibilityRole="button"
              accessibilityState={{ selected: category === item }}
              onPress={() => onChangeCategory(item)}
              style={[styles.filterChip, category === item && styles.filterChipActive]}>
              <Text style={[styles.filterChipText, category === item && styles.filterChipTextActive]}>
                {item === '전체' ? '전체' : boardTitle(item)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={styles.boardBrowseHeader}>
          <View>
            <Text style={styles.communityBrowseTitle}>{category === '전체' ? '전체 게시글' : boardTitle(category)}</Text>
            <Text style={styles.communityBrowseSub}>{ordered.length}개의 글 · {semester}</Text>
          </View>
          <View style={styles.communitySortActions}>
            <TouchableOpacity accessibilityRole="button" onPress={() => setSortBy('new')}>
              <Text style={[styles.communitySortText, sortBy === 'new' && styles.communitySortTextActive]}>최신순</Text>
            </TouchableOpacity>
            <Text style={styles.communitySortText}> · </Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setSortBy('replies')}>
              <Text style={[styles.communitySortText, sortBy === 'replies' && styles.communitySortTextActive]}>댓글순</Text>
            </TouchableOpacity>
          </View>
        </View>
        {loading && <ActivityIndicator style={{ marginTop: 18 }} color={COLORS.accentText} />}
        {!loading && ordered.length === 0 && (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeTitle}>이 조건에 맞는 게시글이 없어요</Text>
            <Text style={styles.noticeBody}>지역이나 학기를 넓혀 보거나 첫 질문을 작성해 보세요.</Text>
          </View>
        )}
        {ordered.length > 0 && (
          <View style={styles.communityFeedCard}>
            {ordered.map((post, i) => (
              <CompactCommunityPost key={post.id} post={post} last={i === ordered.length - 1} onOpen={onOpen} />
            ))}
          </View>
        )}
        <Text style={styles.prototypeNote}>익명 게시글에는 다른 사람의 프로필이 표시되지 않아요. 신고 기록은 운영 검토용으로 따로 저장돼요.</Text>
      </ScrollView>
      <BottomNav active="community" onChat={onChat} unread={unread} onHome={onHome} onFind={onFind} onCommunity={() => {}} onMy={onMy} />
    </Screen>
  );
}

function WritePostScreen({ onCancel, onSubmit, initialCategory = '질문' }) {
  const [category, setCategory] = useState(COMMUNITY_BOARDS.some((item) => item.key === initialCategory) ? initialCategory : '질문');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  async function submit() {
    if (sending) return;
    setSending(true);
    try { await onSubmit({ category, title: title.trim(), body: body.trim(), meta: '내 파견 커뮤니티' }); }
    finally { setSending(false); }
  }
  return (
    <Screen><ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled"><TopHeader title="익명 글쓰기" onBack={onCancel} backLabel="취소" />
      <Text style={styles.fieldLabel}>카테고리</Text><View style={[styles.filterRow, { flexWrap: 'wrap' }]}>{['질문', '생활', '수업', '여행메이트'].map((item) => <TouchableOpacity key={item} style={[styles.filterChip, category === item && styles.filterChipActive]} onPress={() => setCategory(item)}><Text style={[styles.filterChipText, category === item && styles.filterChipTextActive]}>{item}</Text></TouchableOpacity>)}</View>
      <Text style={styles.fieldLabel}>제목</Text><TextInput style={styles.input} value={title} maxLength={120} onChangeText={setTitle} placeholder="제목을 입력하세요" placeholderTextColor={COLORS.placeholder} />
      <Text style={[styles.fieldLabel, { marginTop: 18 }]}>내용</Text><TextInput style={styles.textArea} value={body} maxLength={4000} onChangeText={setBody} placeholder="익명으로 자유롭게 물어보세요" placeholderTextColor={COLORS.placeholder} multiline textAlignVertical="top" />
      <View style={styles.privacyNotice}><Text style={styles.privacyNoticeTitle}>이 글은 사람찾기 프로필과 연결되지 않아요</Text><Text style={styles.privacyNoticeBody}>닉네임, 한국 대학, 파견 프로필은 게시글에 노출되지 않습니다.</Text></View>
      <PrimaryButton disabled={!title.trim() || !body.trim() || sending} label={sending ? '올리는 중...' : '익명으로 올리기'} onPress={submit} />
    </ScrollView></Screen>
  );
}

function PostDetailScreen({ post, verified, onVerify, onBack, onAddComment, onReport }) {
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  async function submitComment() {
    if (!comment.trim() || sending) return;
    setSending(true);
    try { await onAddComment(comment.trim()); setComment(''); }
    catch (_e) { /* caller displays error */ }
    finally { setSending(false); }
  }
  if (!post) return <Screen><TopHeader title="게시글" onBack={onBack} /><View style={styles.emptyState}><Text style={styles.emptyBody}>게시글을 찾을 수 없어요.</Text></View></Screen>;
  return (
    <Screen><TopHeader title="게시글" onBack={onBack} backLabel="‹ 커뮤니티" /><ScrollView contentContainerStyle={styles.postDetailContent} keyboardShouldPersistTaps="handled">
      <Text style={styles.postCategory}>{post.category}</Text><Text style={styles.postDetailTitle}>{post.title}</Text><Text style={styles.postDetailMeta}>익명 · {post.meta} · {post.time}</Text><Text style={styles.postDetailBody}>{post.body}</Text>
      {onReport && <TouchableOpacity onPress={() => onReport(post.id)} style={{ alignSelf: "flex-end", paddingVertical: 12 }}><Text style={styles.moreText}>게시글 신고</Text></TouchableOpacity>}
      <Text style={styles.commentHeader}>댓글 {post.comments.length}</Text>
      {post.comments.map((item, index) => <View key={`${item}-${index}`} style={styles.commentCard}><Text style={styles.commentAuthor}>익명{index + 1}</Text><Text style={styles.commentText}>{item}</Text></View>)}
      {!verified && <View style={{ marginTop: 12 }}><VerifyNotice message="댓글은 대학 인증 후에 쓸 수 있어요." onVerify={onVerify} /></View>}
      {verified && <View style={styles.commentInputRow}><TextInput style={styles.commentInput} value={comment} maxLength={1000} onChangeText={setComment} onSubmitEditing={submitComment} placeholder="익명 댓글 입력" placeholderTextColor={COLORS.placeholder} /><TouchableOpacity disabled={sending || !comment.trim()} style={[styles.commentSend, (sending || !comment.trim()) && styles.saveButtonDisabled]} onPress={submitComment}><Text style={styles.commentSendText}>등록</Text></TouchableOpacity></View>}
    </ScrollView></Screen>
  );
}

function CheckInScreen({ verified, onVerify, onRegister, exchangeInfo, answer, responses = [], preview = false, onRefresh, onAnswer, onChat, onBack }) {
  const [draft, setDraft] = useState(answer);
  const [sending, setSending] = useState(false);
  const revealed = Boolean(answer);
  const responseCount = responses.reduce((sum, item) => sum + Number(item.count || 0), 0);
  const submit = async () => {
    if (!draft.trim() || !exchangeInfo || sending) return;
    setSending(true);
    try { await onAnswer(draft.trim()); } finally { setSending(false); }
  };
  return (
    <Screen><TopHeader title="체크인 방" onBack={onBack} /><ScrollView contentContainerStyle={styles.checkinContent}>
      <View style={styles.roomCard}><Text style={styles.cardEyebrowDark}>MY EXCHANGE ROOM</Text>
        <Text style={styles.roomTitle}>{exchangeInfo ? exchangeInfo.city + ' · ' + exchangeInfo.semester : '파견 정보를 등록하면 방이 만들어져요'}</Text>
        <Text style={styles.roomMeta}>{preview ? '가상 데이터 미리보기' : '현재 체크인 답변 ' + responseCount + '개'} · 익명 체크인</Text>
      </View>
      <Text style={styles.checkinLabel}>이번 체크인</Text>
      <Text style={styles.checkinQuestion}>✈️ 출국 예정일이 언제예요?</Text>
      <Text style={styles.checkinGuide}>답변은 다른 참여자에게 익명으로 공개돼요. 답해야 다른 답변도 볼 수 있어요.</Text>
      {!revealed && !verified && <VerifyNotice message="체크인 방은 누구나 둘러볼 수 있지만, 답변하고 다른 사람의 답을 보려면 대학 인증이 필요해요." onVerify={onVerify} />}
      {!revealed && verified && !exchangeInfo && <View style={styles.mySection}>
        <Text style={styles.profileSectionTitle}>파견 정보가 필요해요</Text>
        <Text style={styles.helperText}>같은 도시와 학기로 가는 사람들과 답변을 나누는 방이라, 파견 대학과 학기를 먼저 등록해야 해요.</Text>
        <TouchableOpacity style={styles.formSubmit} onPress={onRegister}><Text style={styles.formSubmitText}>파견 정보 등록하기</Text></TouchableOpacity>
      </View>}
      {!revealed && verified && exchangeInfo && <>
        <TextInput style={styles.input} value={draft} maxLength={40} onChangeText={setDraft} placeholder="예: 1월 22일" placeholderTextColor={COLORS.placeholder} />
        <PrimaryButton disabled={!draft.trim() || !exchangeInfo || sending} label={sending ? '저장하는 중...' : '답변하고 다른 사람 답 보기'} onPress={submit} />
      </>}
      {revealed && <>
        <View style={styles.myAnswer}><Text style={styles.myAnswerLabel}>내 답변</Text><Text style={styles.myAnswerText}>{answer}</Text></View>
        <View style={styles.sectionRow}><Text style={styles.sectionTitle}>다른 사람들의 답변</Text>{onRefresh && <TouchableOpacity onPress={onRefresh}><Text style={styles.moreText}>새로고침</Text></TouchableOpacity>}</View>
        {responses.length === 0 && <Text style={styles.emptyBody}>아직 집계된 답변이 없어요.</Text>}
        {responses.map((item) => <View key={item.answer} style={styles.answerRow}>
          <Text style={styles.answerLabel}>{item.answer}</Text>
          <View style={styles.answerBarTrack}><View style={[styles.answerBarFill, { width: (responseCount ? Number(item.count) / responseCount * 100 : 0) + '%' }]} /></View>
          <Text style={styles.answerCount}>{item.count}명</Text>
        </View>)}
        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>익명 대화</Text>
        {preview ? CHECKIN_MESSAGES.map((message, index) => <View key={message} style={styles.roomMessage}><Text style={styles.commentAuthor}>예시 익명{index + 1}</Text><Text style={styles.commentText}>{message}</Text></View>)
          : <>
            <Text style={styles.emptyBody}>같은 도시와 학기로 가는 사람들과 익명으로 이야기해요. 이름 대신 번호만 보여요.</Text>
            <PrimaryButton label="익명 대화 들어가기" onPress={onChat} />
          </>}
      </>}
    </ScrollView></Screen>
  );
}

function ChecklistScreen({ verified, onVerify, items, hasHidden, onAdd, onRemove, onRestore, onBack, onToggle }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [group, setGroup] = useState(CHECKLIST_GROUPS[0]);
  const [busy, setBusy] = useState(false);
  const done = items.filter((item) => item.done).length;
  const groups = [...new Set([...CHECKLIST_GROUPS, ...items.map((item) => item.group)])].filter((name) => items.some((item) => item.group === name));

  async function run(action) {
    if (busy) return;
    setBusy(true);
    try { await action(); } finally { setBusy(false); }
  }
  const add = () => run(async () => { if (title.trim() && await onAdd(title.trim(), group)) setTitle(''); });
  // A default item can be brought back; an added one cannot, so only that one asks first.
  const remove = (item) => {
    if (!item.custom) { run(() => onRemove(item)); return; }
    Alert.alert('항목 삭제', `"${item.title}" 항목을 삭제할까요? 되돌릴 수 없어요.`, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => run(() => onRemove(item)) },
    ]);
  };

  return (
    <Screen><TopHeader title="준비 체크" onBack={onBack} /><ScrollView contentContainerStyle={styles.checklistContent} keyboardShouldPersistTaps="handled">
      {!verified && <VerifyNotice message="준비 목록은 누구나 볼 수 있지만, 체크해서 저장하려면 대학 인증이 필요해요." onVerify={onVerify} />}
      <View style={styles.progressCard}>
        <View style={[styles.sectionRow, { marginBottom: 0 }]}>
          <Text style={styles.progressTitle}>교환 준비 {done}/{items.length}</Text>
          {verified && <TouchableOpacity accessibilityRole="button" style={styles.checkEditButton} onPress={() => setEditing((value) => !value)}><Text style={styles.moreText}>{editing ? '완료' : '편집'}</Text></TouchableOpacity>}
        </View>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${items.length ? (done / items.length) * 100 : 0}%` }]} /></View>
      </View>
      {editing && <View style={styles.mySection}>
        <Text style={styles.profileSectionTitle}>항목 추가</Text>
        <View style={[styles.filterRowWrap, { marginBottom: 12 }]}>{CHECKLIST_GROUPS.map((name) => <ChoiceChip key={name} label={name} active={group === name} onPress={() => setGroup(name)} />)}</View>
        <TextInput style={styles.input} value={title} maxLength={60} onChangeText={setTitle} onSubmitEditing={add} placeholder="예: 국제학생증 만들기" placeholderTextColor={COLORS.placeholder} />
        <TouchableOpacity disabled={busy || !title.trim()} style={[styles.formSubmit, (busy || !title.trim()) && styles.saveButtonDisabled]} onPress={add}><Text style={styles.formSubmitText}>추가하기</Text></TouchableOpacity>
        {hasHidden && <SecondaryButton label="삭제한 기본 항목 되돌리기" onPress={() => run(onRestore)} />}
      </View>}
      {items.length === 0 && <Text style={styles.emptyBody}>항목이 없어요. 편집을 눌러 추가해 보세요.</Text>}
      {groups.map((name) => <View key={name}><Text style={styles.checkGroup}>{name}</Text>{items.filter((item) => item.group === name).map((item) => (
        <View key={item.id} style={styles.checkItem}>
          <TouchableOpacity disabled={!verified || editing} style={styles.checkItemMain} onPress={() => onToggle(item.id)}><View style={[styles.checkBox, item.done && styles.checkBoxDone]}><Text style={styles.checkMark}>{item.done ? '✓' : ''}</Text></View><Text style={[styles.checkText, { flex: 1 }, item.done && styles.checkTextDone]}>{item.title}</Text></TouchableOpacity>
          {editing && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${item.title} 삭제`} disabled={busy} style={styles.checkDelete} onPress={() => remove(item)}><Text style={styles.checkDeleteText}>삭제</Text></TouchableOpacity>}
        </View>
      ))}</View>)}
    </ScrollView></Screen>
  );
}

const PLACEHOLDER_NICKNAMES = ['교환학생', '익명교환학생'];
const isPlaceholderNickname = (name) => PLACEHOLDER_NICKNAMES.includes(name.replace(/\s+/g, ''));
const checkNickname = async (name) => (isCloudConfigured ? isNicknameAvailable(name) : !isPlaceholderNickname(name) && !SAMPLE_USERS.some((user) => user.nickname === name));

// onStatus reports 'ok', 'taken' or 'checking'. The server checks again when saving.
function NicknameField({ value, savedValue, onChange, onStatus }) {
  const [message, setMessage] = useState('');
  const [bad, setBad] = useState(false);
  const [making, setMaking] = useState(false);
  const name = value.trim();

  useEffect(() => {
    const show = (status, text) => { onStatus(status); setBad(status === 'taken'); setMessage(text); };
    if (!name) { show('taken', '닉네임을 입력해 주세요.'); return undefined; }
    if (isPlaceholderNickname(name)) { show('taken', '기본 이름이에요. 나만의 이름을 만들어 주세요.'); return undefined; }
    if (name === (savedValue || '').trim()) { show('ok', '지금 쓰고 있는 이름이에요.'); return undefined; }
    show('checking', '확인하는 중...');
    let active = true;
    const timer = setTimeout(() => {
      checkNickname(name)
        .then((free) => { if (active) show(free ? 'ok' : 'taken', free ? '사용할 수 있는 이름이에요.' : '이미 사용 중인 이름이에요.'); })
        // A failed check must not block saving: the server still refuses a taken name.
        .catch((e) => { if (active) show('ok', friendlyError(e)); });
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [name, savedValue]);

  async function makeRandom() {
    if (making) return;
    setMaking(true);
    try { onChange(await randomNickname(checkNickname)); }
    catch (e) { setBad(true); setMessage(friendlyError(e)); }
    finally { setMaking(false); }
  }

  return (
    <Field label="닉네임">
      <TextInput style={[styles.input, bad && styles.inputRequired]} value={value} maxLength={20} onChangeText={onChange} placeholder="다른 사람과 겹치지 않는 이름" placeholderTextColor={COLORS.placeholder} />
      <Text style={[styles.nicknameStatus, bad && { color: COLORS.error }]}>{message}</Text>
      <TouchableOpacity accessibilityRole="button" disabled={making} style={[styles.secondaryButton, { marginTop: 8 }, making && styles.saveButtonDisabled]} onPress={makeRandom}><Text style={styles.secondaryButtonText}>{making ? '만드는 중...' : '랜덤으로 이름 만들기'}</Text></TouchableOpacity>
    </Field>
  );
}

function AvatarPicker({ userId, name, hasPhoto, onChange, onClear }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action) {
    if (busy) return;
    setError('');
    setBusy(true);
    try { await action(); }
    catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }
  const pick = () => run(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true });
    if (result.canceled) return;
    const image = result.assets?.[0];
    if (!image?.base64) throw new Error('이 사진은 쓸 수 없어요. 다른 사진을 골라 주세요.');
    await onChange(image.base64);
  });
  return (
    <View style={styles.avatarPicker}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="프로필 사진 바꾸기" disabled={busy} onPress={pick}><Avatar userId={userId} name={name} size={84} /></TouchableOpacity>
      <View style={{ flex: 1 }}>
        <View style={[styles.filterRowWrap, { marginTop: 0 }]}>
          <ChoiceChip label={busy ? '저장하는 중...' : hasPhoto ? '사진 바꾸기' : '사진 넣기'} active onPress={pick} />
          {hasPhoto && <ChoiceChip label="사진 지우기" onPress={() => run(onClear)} />}
        </View>
        <Text style={[styles.helperText, { marginTop: 8, marginBottom: 0 }]}>닉네임이 보이는 곳에 함께 보여요. 익명으로 쓴 곳에는 보이지 않아요.</Text>
        {!!error && <Text style={styles.searchError}>{error}</Text>}
      </View>
    </View>
  );
}

function MyScreen({ onChat, unread, userId, onChangeAvatar, onClearAvatar, profile, exchangeInfo, exchangeInterest, verification, onVerify, onSave, onSaveVisibility, onSignOut, onBack, onEditExchange, onFind, onCommunity }) {
  const [draft, setDraft] = useState({ ...profile, interestsText: profile.interests.join(', '), styleText: profile.style.join(', ') });
  const [nicknameStatus, setNicknameStatus] = useState('ok');
  const [saving, setSaving] = useState(false);
  async function save() {
    if (saving) return;
    setSaving(true);
    try { await saveDraft(); } finally { setSaving(false); }
  }
  async function flip(key) {
    if (saving) return;
    const next = !draft[key];
    setDraft((prev) => ({ ...prev, [key]: next }));
    setSaving(true);
    try {
      if (!await onSaveVisibility({ [key]: next })) setDraft((prev) => ({ ...prev, [key]: !next }));
    } finally { setSaving(false); }
  }
  const visibilityText = !profile.discoverable ? '지금은 비공개예요. 목록에는 안 나오고, 내 닉네임을 정확히 아는 사람만 찾아서 친구 요청을 보낼 수 있어요.'
    : verification?.status === 'verified' ? '지금 공개 중이에요. 교환학생 찾기와 닉네임 검색에 나타나요.'
      : '공개로 저장됐지만, 대학 인증을 마쳐야 다른 사람에게 나타나요.';
  const saveDraft = () => onSave({ nickname: draft.nickname.trim(), homeUniversity: draft.homeUniversity.trim(), showHomeUniversity: draft.showHomeUniversity, discoverable: draft.discoverable !== false, intro: draft.intro.trim(), interests: splitTags(draft.interestsText), style: splitTags(draft.styleText) });
  return (
    <Screen><TopHeader title="마이" onBack={onBack} /><ScrollView contentContainerStyle={styles.myContent} keyboardShouldPersistTaps="handled">
      <View style={styles.mySection}><Text style={styles.profileSectionTitle}>사람찾기 공개 프로필</Text><Text style={styles.helperText}>이 정보는 사람찾기에서만 사용돼요. 익명 커뮤니티와 연결되지 않습니다.</Text>
        {onChangeAvatar && <AvatarPicker userId={userId} name={profile.nickname} hasPhoto={Boolean(profile.avatarPath)} onChange={onChangeAvatar} onClear={onClearAvatar} />}
        <NicknameField value={draft.nickname} savedValue={profile.nickname} onChange={(v) => setDraft((prev) => ({ ...prev, nickname: v }))} onStatus={setNicknameStatus} />
        <Field label="한줄소개"><TextInput style={styles.textAreaSmall} multiline value={draft.intro} onChangeText={(v) => setDraft({ ...draft, intro: v })} /></Field>
        <Field label="관심사 (쉼표로 구분)"><TextInput style={styles.input} value={draft.interestsText} onChangeText={(v) => setDraft({ ...draft, interestsText: v })} /></Field>
        <Field label="여행/생활 스타일 (쉼표로 구분)"><TextInput style={styles.input} value={draft.styleText} onChangeText={(v) => setDraft({ ...draft, styleText: v })} /></Field>
      </View>
      <View style={styles.mySection}><Text style={styles.profileSectionTitle}>사람찾기 참여 설정</Text><Text style={styles.helperText}>기본은 비공개예요. 켜거나 끄면 바로 저장돼요.</Text><TouchableOpacity accessibilityRole="switch" accessibilityState={{ checked: draft.discoverable !== false }} disabled={saving} style={styles.toggleRow} onPress={() => flip('discoverable')}><Text style={styles.toggleLabel}>다른 학생에게 내 프로필 공개</Text><View style={[styles.toggle, draft.discoverable !== false && styles.toggleOn]}><View style={[styles.toggleDot, draft.discoverable !== false && styles.toggleDotOn]} /></View></TouchableOpacity><Text style={styles.nicknameStatus}>{visibilityText}</Text></View>
       <View style={styles.mySection}><Text style={styles.profileSectionTitle}>한국 대학 공개</Text><TextInput style={styles.input} value={draft.homeUniversity} onChangeText={(v) => setDraft({ ...draft, homeUniversity: v })} placeholder="한국 소속 대학" placeholderTextColor={COLORS.placeholder} />
        <TouchableOpacity accessibilityRole="switch" accessibilityState={{ checked: Boolean(draft.showHomeUniversity) }} disabled={saving} style={styles.toggleRow} onPress={() => flip('showHomeUniversity')}><Text style={styles.toggleLabel}>사람찾기에서 한국 대학 공개</Text><View style={[styles.toggle, draft.showHomeUniversity && styles.toggleOn]}><View style={[styles.toggleDot, draft.showHomeUniversity && styles.toggleDotOn]} /></View></TouchableOpacity>
      </View>
      <PrimaryButton disabled={saving || nicknameStatus !== 'ok'} label={saving ? '저장하는 중...' : nicknameStatus === 'taken' ? '닉네임을 바꿔 주세요' : '프로필 저장'} onPress={save} />
      <View style={styles.mySection}><Text style={styles.profileSectionTitle}>대학 인증</Text><Text style={styles.helperText}>{verificationCopy(verification).body}</Text><ProfileRow label="상태" value={verificationCopy(verification).label} />{verification?.status !== 'verified' && <SecondaryButton label="인증하러 가기" onPress={onVerify} />}</View>
      <View style={styles.mySection}><Text style={styles.profileSectionTitle}>내 파견 정보</Text>{exchangeInfo ? <><ProfileRow label="대학" value={exchangeInfo.universityName} /><ProfileRow label="학기" value={exchangeInfo.semester} /><SecondaryButton label="파견 정보 수정" onPress={onEditExchange} /></> : exchangeInterest ? <><ProfileRow label="관심" value={interestLabel(exchangeInterest)} /><SecondaryButton label="파견 정보 수정" onPress={onEditExchange} /></> : <SecondaryButton label="파견 정보 등록" onPress={onEditExchange} />}</View>
      <View style={styles.mySection}><Text style={styles.profileSectionTitle}>화면 모드</Text><View style={[styles.filterRowWrap, { marginTop: 0 }]}>
        <ChoiceChip label="다크" active={getThemeMode() === 'dark'} onPress={() => setThemeMode('dark')} />
        <ChoiceChip label="화이트" active={getThemeMode() === 'light'} onPress={() => setThemeMode('light')} />
      </View></View>
      {onSignOut && <SecondaryButton label="로그아웃" onPress={onSignOut} />}
    </ScrollView><BottomNav active="my" onChat={onChat} unread={unread} onHome={onBack} onFind={onFind} onCommunity={onCommunity} onMy={() => {}} /></Screen>
  );
}

function HomeScreen({ onChat, unread, exchangeInfo, exchangeInterest, listings, onMarket, onOpenChat, onFriends, onFaq, friendRequests, profile, posts, preview, onRegister, onFind, onCommunity, onFavoriteBoard, onToggleFavorite, favorites, onOpenPost, communitySemester, onCheckin, onChecklist, onMy }) {
  const place = exchangeInfo?.universityName || (exchangeInterest ? interestLabel(exchangeInterest) : '');
  return (
    <Screen><ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <View style={styles.homeTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.homeTopSub} numberOfLines={1}>{place || `${profile.nickname}님, 안녕하세요`}</Text>
          <Text style={styles.homeBrand}>교환점<Text style={styles.brandDot}>.</Text></Text>
        </View>
        <IconButton icon={ICONS.search} label="교환학생 찾기" onPress={onFind} />
        <IconButton icon={ICONS.user} label="마이" onPress={onMy} />
      </View>
      <MyExchangeCard exchangeInfo={exchangeInfo} exchangeInterest={exchangeInterest} onRegister={onRegister} onOpen={onMy} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shortcutScroll} contentContainerStyle={styles.shortcutRow}>
        <Shortcut icon={ICONS.plane} label={'교환학생\n찾기'} onPress={onFind} />
        <Shortcut icon={ICONS.pin} label="체크인 방" onPress={onCheckin} />
        <Shortcut icon={ICONS.check} label="준비 체크" onPress={onChecklist} />
        <Shortcut icon={ICONS.hash} label="오픈채팅" onPress={onOpenChat} />
        <Shortcut icon={ICONS.bag} label="중고거래" onPress={onMarket} />
        <Shortcut icon={ICONS.friends} label={'친구\n메시지'} badge={friendRequests} onPress={onFriends} />
        <Shortcut icon={ICONS.faq} label={'자주 묻는\n질문'} onPress={onFaq} />
      </ScrollView>
      <Text style={styles.communityHomeTerm}>교환학생 게시판 · {communitySemester}</Text>
      <HomeCommunitySection
        favorites={favorites} onToggleFavorite={onToggleFavorite}
        onOpenBoard={onFavoriteBoard} posts={posts}
        onOpenPost={onOpenPost} onAllPosts={onCommunity} preview={preview}
      />
      <TouchableOpacity activeOpacity={0.85} style={styles.marketBlock} onPress={onMarket}>
        <View style={styles.sectionRow}><Text style={styles.marketBlockTitle}>중고거래</Text><Text style={styles.moreTextOnBlock}>전체보기 ›</Text></View>
        <Text style={styles.marketBlockBody}>그 나라에서 필요한 물건, 교환학생끼리 사고팔아요.</Text>
        {listings.slice(0, 2).map((item) => <View key={item.id} style={styles.marketPreviewRow}><Text numberOfLines={1} style={styles.marketPreviewTitle}>{item.title}</Text><Text style={styles.marketPreviewPrice}>{item.priceText}</Text></View>)}
        {listings.length === 0 && <Text style={styles.marketPreviewEmpty}>아직 올라온 물건이 없어요. 첫 물건을 올려 보세요.</Text>}
      </TouchableOpacity>
    </ScrollView><BottomNav active="home" onChat={onChat} unread={unread} onHome={() => {}} onFind={onFind} onCommunity={onCommunity} onMy={onMy} /></Screen>
  );
}

function MyExchangeCard({ exchangeInfo, exchangeInterest, onRegister, onOpen }) {
  if (exchangeInfo) {
    return (
      <TouchableOpacity activeOpacity={0.8} style={[styles.destinationCard, styles.destinationCompact]} onPress={onOpen} accessibilityRole="button" accessibilityLabel={exchangeInfo.universityName + ', 마이에서 파견 정보 보기'}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardEyebrow}>MY EXCHANGE</Text>
          <Text style={styles.destinationTitle}>{exchangeInfo.universityName}</Text>
          <Text style={[styles.destinationBody, { marginTop: 4 }]}>{[exchangeInfo.country, exchangeInfo.city].filter(Boolean).join(' · ')}</Text>
        </View>
        <Text style={styles.studentArrow}>›</Text>
      </TouchableOpacity>
    );
  }
  if (exchangeInterest) {
    return (
      <View style={styles.destinationCard}>
        <Text style={styles.cardEyebrow}>MY INTEREST</Text>
        <Text style={styles.destinationTitle}>{interestLabel(exchangeInterest)}</Text>
        <Text style={styles.destinationBody}>아직 파견이 정해지지 않았어요. 정해지면 파견 정보를 등록해 주세요.</Text>
        <TouchableOpacity style={styles.registerButton} onPress={onRegister}><Text style={styles.registerButtonText}>파견 정보 등록하기</Text></TouchableOpacity>
      </View>
    );
  }
  return (
    <View style={styles.destinationCard}>
      <Text style={styles.cardEyebrow}>MY EXCHANGE</Text>
      <Text style={styles.destinationTitle}>아직 파견 정보를 등록하지 않았어요</Text>
      <Text style={styles.destinationBody}>대학과 학기를 등록하면 같은 파견지의 사람과 정보를 바로 찾을 수 있어요.</Text>
      <TouchableOpacity style={styles.registerButton} onPress={onRegister}><Text style={styles.registerButtonText}>파견 정보 등록하기</Text></TouchableOpacity>
    </View>
  );
}

function OnboardingFlow({ profile, exchangeInfo, exchangeInterest, verification, onSendCode, onCheckCode, onSaveProfile, onFinish }) {
  const [step, setStep] = useState(1);
  const [reachedLastStep, setReachedLastStep] = useState(false);
  const [nicknameStatus, setNicknameStatus] = useState('checking');
  const [draft, setDraft] = useState({ ...profile, interestsText: profile.interests.join(', '), styleText: profile.style.join(', ') });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const preview = !isCloudConfigured;

  async function saveProfileStep() {
    if (!draft.nickname.trim()) { setError('닉네임을 입력해 주세요.'); return; }
    setError('');
    setSaving(true);
    try {
      await onSaveProfile({ nickname: draft.nickname.trim(), homeUniversity: draft.homeUniversity.trim(), showHomeUniversity: draft.showHomeUniversity, discoverable: draft.discoverable, intro: draft.intro.trim(), interests: splitTags(draft.interestsText), style: splitTags(draft.styleText) });
      setReachedLastStep(true);
      setStep(3);
    } catch (e) { setError(friendlyError(e)); }
    finally { setSaving(false); }
  }

  return (
    <View style={{ flex: 1 }}>
      {step === 1 && (
        <Screen><ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
          <StepHeader step={1} title="대학 정보 등록" body="재학 중인 대학의 학교 메일로 인증해 주세요. 지금 하지 않아도 둘러볼 수 있지만, 글쓰기·오픈채팅·중고거래 같은 기능을 쓰려면 인증이 필요해요." />
          <Field label="한국 소속 대학"><TextInput style={styles.input} value={draft.homeUniversity} onChangeText={(v) => setDraft({ ...draft, homeUniversity: v })} placeholder="예: 국민대학교" placeholderTextColor={COLORS.placeholder} /></Field>
          <VerificationForm verification={verification} preview={preview} onSendCode={onSendCode} onCheckCode={onCheckCode} onDone={() => setStep(2)} />
          <TouchableOpacity style={styles.skipButton} onPress={() => setStep(2)}><Text style={styles.skipButtonText}>{verification?.status === 'verified' ? '다음으로' : '나중에 하기'}</Text></TouchableOpacity>
        </ScrollView></Screen>
      )}
      {step === 2 && (
        <Screen><ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
          <StepHeader step={2} onBack={() => setStep(1)} title="내 프로필 작성" body="나중에 마이에서 언제든 수정할 수 있어요." />
          <View style={styles.mySection}>
            <NicknameField value={draft.nickname} savedValue={profile.nickname} onChange={(v) => setDraft((prev) => ({ ...prev, nickname: v }))} onStatus={setNicknameStatus} />
            <Field label="한줄소개"><TextInput style={styles.textAreaSmall} multiline value={draft.intro} onChangeText={(v) => setDraft({ ...draft, intro: v })} placeholder="예: 여행이랑 카페 좋아해요." placeholderTextColor={COLORS.placeholder} /></Field>
            <Field label="관심사 (쉼표로 구분)"><TextInput style={styles.input} value={draft.interestsText} onChangeText={(v) => setDraft({ ...draft, interestsText: v })} placeholder="예: 여행, 카페, 맛집" placeholderTextColor={COLORS.placeholder} /></Field>
            <Field label="여행/생활 스타일 (쉼표로 구분)"><TextInput style={styles.input} value={draft.styleText} onChangeText={(v) => setDraft({ ...draft, styleText: v })} placeholder="예: 계획형, 주말여행 자주" placeholderTextColor={COLORS.placeholder} /></Field>
          </View>
          {!!error && <Text style={styles.inlineError}>{error}</Text>}
          <PrimaryButton disabled={saving || nicknameStatus !== 'ok'} label={saving ? '저장하는 중...' : nicknameStatus === 'taken' ? '닉네임을 정해 주세요' : '다음으로'} onPress={saveProfileStep} />
        </ScrollView></Screen>
      )}
      {/* Stays mounted while going back so what was typed in step 3 is kept. */}
      {reachedLastStep && (
        <View style={{ flex: 1, display: step === 3 ? 'flex' : 'none' }}>
          <ExchangeRegistrationScreen onboarding initialValue={exchangeInfo} initialInterest={exchangeInterest} onCancel={() => setStep(2)} onSave={onFinish} />
        </View>
      )}
    </View>
  );
}

function StepHeader({ step, title, body, onBack }) {
  return (
    <View style={styles.stepHeader}>
      <View style={styles.stepTopRow}>
        {onBack ? <TouchableOpacity onPress={onBack}><Text style={styles.stepBack}>‹ 이전</Text></TouchableOpacity> : <View />}
        <Text style={styles.stepCount}>{step} / 3단계</Text>
      </View>
      <View style={styles.stepTrack}><View style={[styles.stepFill, { width: `${(step / 3) * 100}%` }]} /></View>
      <Text style={styles.stepTitle}>{title}</Text>
      <Text style={styles.stepBody}>{body}</Text>
    </View>
  );
}

function verificationCopy(verification) {
  if (verification?.status === 'verified') return { label: '인증 완료', body: '대학 인증이 완료됐어요. 모든 기능을 사용할 수 있어요.' };
  return { label: '미인증', body: '재학 중인 대학의 학교 메일로 인증하면 글쓰기·오픈채팅·중고거래 같은 기능을 쓸 수 있어요.' };
}

const CODE_RESULT_MESSAGES = {
  invalid: '인증 코드가 맞지 않아요. 다시 확인해 주세요.',
  expired: '인증 코드가 만료됐어요. 메일을 다시 받아 주세요.',
  too_many: '여러 번 틀렸어요. 메일을 다시 받아 주세요.',
  no_code: '먼저 인증 메일을 받아 주세요.',
  taken: '이미 다른 계정에서 인증한 메일이에요.',
};

function VerificationForm({ verification, preview, onSendCode, onCheckCode, onDone }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const copy = verificationCopy(verification);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function send() {
    if (!isUniversityEmail(email)) { setError('재학 중인 대학의 학교 메일을 입력해 주세요. (예: name@kookmin.ac.kr)'); return; }
    setError('');
    setBusy(true);
    try {
      await onSendCode(email);
      setSentTo(email.trim().toLowerCase());
      setCode('');
      setCooldown(60);
    } catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }

  async function confirm() {
    setError('');
    setBusy(true);
    try {
      const result = await onCheckCode(sentTo, code);
      if (result === 'verified') onDone?.();
      else setError(CODE_RESULT_MESSAGES[result] || '인증하지 못했어요. 다시 시도해 주세요.');
    } catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }

  return (
    <View style={[styles.mySection, { marginTop: 16 }]}>
      <Text style={styles.profileSectionTitle}>학교 메일 인증</Text>
      <Text style={styles.helperText}>{copy.body}</Text>
      {verification?.status === 'verified' ? <>
        <ProfileRow label="상태" value={copy.label} />
        {!!verification.email && <ProfileRow label="학교 메일" value={verification.email} />}
      </> : <>
        <Text style={styles.fieldLabel}>학교 메일</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="name@kookmin.ac.kr" placeholderTextColor={COLORS.placeholder} />
        <TouchableOpacity disabled={busy || cooldown > 0 || !email.trim()} style={[styles.secondaryButton, (busy || cooldown > 0 || !email.trim()) && styles.saveButtonDisabled]} onPress={send}><Text style={styles.secondaryButtonText}>{cooldown > 0 ? `다시 보내기 (${cooldown}초)` : sentTo ? '인증 메일 다시 보내기' : '인증 메일 보내기'}</Text></TouchableOpacity>
        {!!sentTo && <>
          <Text style={styles.selectedFile}>{sentTo}(으)로 6자리 코드를 보냈어요. 10분 안에 입력해 주세요.</Text>
          <TextInput style={[styles.input, { marginTop: 10 }]} value={code} maxLength={6} onChangeText={setCode} keyboardType="number-pad" placeholder="인증 코드 6자리" placeholderTextColor={COLORS.placeholder} />
          <TouchableOpacity disabled={busy || code.trim().length !== 6} style={[styles.formSubmit, (busy || code.trim().length !== 6) && styles.saveButtonDisabled]} onPress={confirm}><Text style={styles.formSubmitText}>{busy ? '확인하는 중...' : '인증하기'}</Text></TouchableOpacity>
        </>}
        {!!error && <Text style={styles.searchError}>{error}</Text>}
      </>}
      {preview && <Text style={styles.prototypeNote}>미리보기에서는 메일을 보내지 않아요. 인증 코드에 123456을 입력하세요.</Text>}
    </View>
  );
}

const MARKET_RANGES = [5, 10, 30];

function listingDistance(area, listing) {
  if (!area || listing.placeLat == null || listing.placeLng == null) return null;
  return distanceKm(area.lat, area.lng, listing.placeLat, listing.placeLng);
}

function MarketScreen({ listings, loading, error, preview, place, area, onArea, onRefresh, onBack, onWrite, onChats, onOpen }) {
  const countryCode = place?.countryCode || '';
  const [scope, setScope] = useState('near');
  const [range, setRange] = useState(10);
  const [category, setCategory] = useState('전체');
  const located = area && !area.expired;
  const items = listings.map((item) => ({ ...item, km: listingDistance(area, item) }))
    .filter((item) => scope === 'all' || (scope === 'country' ? item.countryCode === countryCode : item.km != null && item.km <= range))
    .filter((item) => category === '전체' || item.category === category);
  return (
    <Screen>
      <View style={styles.marketTop}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="홈으로" onPress={onBack} style={styles.marketBack}><Text style={styles.marketBackText}>‹</Text></TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="위치 인증" style={styles.marketAreaButton} onPress={onArea}>
          <Text numberOfLines={1} style={styles.marketAreaText}>{area ? area.label : '위치 인증하기'}</Text>
          <Text style={styles.moreText}>{area ? (area.expired ? '다시 인증 ›' : '변경 ›') : '›'}</Text>
        </TouchableOpacity>
        {onRefresh && <TouchableOpacity accessibilityRole="button" accessibilityLabel="새로고침" style={styles.marketIcon} onPress={onRefresh}><Text style={styles.marketIconText}>↻</Text></TouchableOpacity>}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="내 채팅" style={styles.marketIcon} onPress={onChats}><Text style={styles.marketIconText}>{'✉\uFE0E'}</Text></TouchableOpacity>
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.marketChips}>
          <ChoiceChip label="내 주변" active={scope === 'near'} onPress={() => setScope('near')} />
          {!!countryCode && <ChoiceChip label={place.country || '내 나라'} active={scope === 'country'} onPress={() => setScope('country')} />}
          <ChoiceChip label="전체" active={scope === 'all'} onPress={() => setScope('all')} />
          <View style={styles.marketChipLine} />
          {['전체', ...MARKET_CATEGORIES].map((item) => <ChoiceChip key={item} label={item === '전체' ? '모든 종류' : item} active={category === item} onPress={() => setCategory(item)} />)}
        </ScrollView>
      </View>
      <ScrollView contentContainerStyle={styles.marketList} showsVerticalScrollIndicator={false}>
        {preview && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>가상 데이터 미리보기</Text><Text style={styles.noticeBody}>아래 물건은 화면 확인용 샘플이에요.</Text></View>}
        {scope === 'near' && located && <View style={[styles.filterRowWrap, { marginTop: 0, marginBottom: 6 }]}>{MARKET_RANGES.map((km) => <ChoiceChip key={km} label={`${km}km`} active={range === km} onPress={() => setRange(km)} />)}</View>}
        {!!error && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>중고거래를 불러오지 못했어요</Text><Text style={styles.noticeBody}>{error}</Text></View>}
        {loading && listings.length === 0 && <ActivityIndicator style={{ marginVertical: 16 }} color={COLORS.accentText} />}
        {scope === 'near' && !located ? (
          <View style={styles.mySection}>
            <Text style={styles.profileSectionTitle}>{area ? '위치를 다시 인증해 주세요' : '위치를 인증하면 주변 물건이 보여요'}</Text>
            <Text style={styles.helperText}>인증한 곳 가까이에서 거래할 수 있는 물건만 모아서 보여드려요. 지금은 '전체'에서 둘러볼 수 있어요.</Text>
            <TouchableOpacity style={styles.formSubmit} onPress={onArea}><Text style={styles.formSubmitText}>위치 인증하기</Text></TouchableOpacity>
          </View>
        ) : !error && !loading && items.length === 0 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>{scope === 'near' ? `${range}km 안에 올라온 물건이 없어요` : '아직 올라온 물건이 없어요'}</Text><Text style={styles.noticeBody}>{scope === 'near' ? '범위를 넓히거나 전체에서 찾아보세요.' : '첫 물건을 올려 보세요.'}</Text></View>}
        {(scope !== 'near' || located) && items.map((item) => (
          <TouchableOpacity key={item.id} accessibilityRole="button" style={styles.marketRow} onPress={() => onOpen(item.id)}>
            {item.photoUrl ? <Image style={styles.marketRowPhoto} source={{ uri: item.photoUrl }} resizeMode="cover" /> : <View style={[styles.marketRowPhoto, styles.marketRowNoPhoto]}><Text style={styles.postMeta}>사진 없음</Text></View>}
            <View style={styles.marketRowBody}>
              <Text numberOfLines={2} style={styles.marketRowTitle}>{item.title}</Text>
              <Text numberOfLines={1} style={styles.marketRowMeta}>{[item.placeName || item.city, distanceLabel(item.km), timeAgo(item.createdAt)].filter(Boolean).join(' · ')}</Text>
              <View style={styles.inlineRow}>{item.status !== 'selling' && <Text style={styles.reasonBadge}>{LISTING_STATUS[item.status]}</Text>}<Text style={styles.marketRowPrice}>{item.priceText}</Text></View>
              <Text numberOfLines={1} style={styles.marketRowSeller}>{item.sellerNickname}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <TouchableOpacity accessibilityRole="button" style={styles.marketFab} onPress={onWrite}><Text style={styles.marketFabText}>＋ 글쓰기</Text></TouchableOpacity>
    </Screen>
  );
}

function MarketAreaScreen({ area, suggestion, gate = false, onBack, onSave }) {
  const [position, setPosition] = useState(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(locationBlockedReason());

  async function locate() {
    setError('');
    setBusy(true);
    try {
      const found = await currentPosition();
      setPosition(found);
      const km = suggestion ? distanceKm(found.lat, found.lng, suggestion.latitude, suggestion.longitude) : null;
      if (!label) setLabel(km != null && km <= 50 ? suggestion.city : '');
    } catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }

  async function submit() {
    setError('');
    setBusy(true);
    try { await onSave(position, label.trim()); }
    catch (e) { setError(friendlyError(e)); setBusy(false); }
  }

  return (
    <Screen><TopHeader title="위치 인증" onBack={onBack} backLabel="‹ 뒤로" /><ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
      {gate && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>물건을 올리려면 위치 인증이 필요해요</Text><Text style={styles.noticeBody}>가까운 사람끼리 안전하게 거래하기 위해서예요.</Text></View>}
      <View style={styles.mySection}>
        <Text style={styles.profileSectionTitle}>{area ? `지금 인증된 곳: ${area.label}${area.expired ? ' (만료)' : ''}` : '지금 있는 곳을 인증해요'}</Text>
        <Text style={styles.helperText}>내 위치는 약 1km 단위로만 저장되고 나만 볼 수 있어요. 버튼을 누를 때만 확인하고, 30일마다 다시 인증해요.</Text>
        <TouchableOpacity disabled={busy} style={[styles.formSubmit, busy && styles.saveButtonDisabled]} onPress={locate}><Text style={styles.formSubmitText}>{busy && !position ? '위치 찾는 중...' : position ? '위치 다시 찾기' : '현재 위치로 인증하기'}</Text></TouchableOpacity>
      </View>
      {position && <>
        <PlaceMap lat={position.lat} lng={position.lng} />
        <Field label="동네 이름"><TextInput style={styles.input} value={label} maxLength={40} onChangeText={setLabel} placeholder="예: 안암동, Dublin 9" placeholderTextColor={COLORS.placeholder} /></Field>
        <PrimaryButton disabled={busy || !label.trim()} label={busy ? '저장하는 중...' : '이 위치로 저장하기'} onPress={submit} />
      </>}
      {!!error && <Text style={styles.inlineError}>{error}</Text>}
    </ScrollView></Screen>
  );
}

function WriteListingScreen({ area, onCancel, onSubmit }) {
  const [title, setTitle] = useState('');
  const [priceText, setPriceText] = useState('');
  const [category, setCategory] = useState(MARKET_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [spot, setSpot] = useState({ lat: area.lat, lng: area.lng });
  const [spotChosen, setSpotChosen] = useState(false);
  const [handoffDateText, setHandoffDateText] = useState('');
  const [handoffNote, setHandoffNote] = useState('');
  const [canHold, setCanHold] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const missing = [!photo && '사진', !title.trim() && '제목', !priceText.trim() && '가격', (!placeName.trim() || !spotChosen) && '거래 장소'].filter(Boolean);

  async function choosePhoto() {
    if (picking || saving) return;
    setPicking(true);
    setError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1],
        quality: 0.75, base64: true,
      });
      if (result.canceled) return;
      const image = result.assets?.[0];
      if (!image?.base64) throw new Error('이 사진은 첨부할 수 없어요. 다른 사진을 선택해 주세요.');
      if ((image.fileSize && image.fileSize > 5 * 1024 * 1024)
          || image.base64.length * 0.75 > 5 * 1024 * 1024) {
        throw new Error('사진은 5MB 이하로 첨부해 주세요.');
      }
      setPhoto({ uri: image.uri, base64: image.base64 });
    } catch (e) { setError(friendlyError(e)); }
    finally { setPicking(false); }
  }

  async function submit() {
    if (missing.length) { setError('아직 비어 있어요: ' + missing.join(', ')); return; }
    if (distanceKm(area.lat, area.lng, spot.lat, spot.lng) > 30) { setError('거래 장소는 인증한 위치에서 30km 안이어야 해요.'); return; }
    const handoffDate = handoffDateText.trim() ? toIsoDate(handoffDateText) : '';
    if (handoffDateText.trim() && !handoffDate) { setError('인계 날짜는 2027-06-15처럼 입력해 주세요.'); return; }
    setError('');
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(), priceText: priceText.trim(), category, description: description.trim(),
        placeName: placeName.trim(), placeLat: spot.lat, placeLng: spot.lng,
        handoffDate, handoffNote: handoffNote.trim(), canHold, photo,
      });
    } catch (e) { setError(friendlyError(e)); setSaving(false); }
  }

  return (
    <Screen><TopHeader title="내 물건 팔기" onBack={onCancel} backLabel="취소" />
      <ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
        <Field label="사진 (필수)">
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="사진 고르기" disabled={saving || picking} onPress={choosePhoto} style={styles.marketPhotoPicker}>
            {photo ? <Image source={{ uri: photo.uri }} style={styles.marketPhotoPreview} resizeMode="cover" />
              : <View style={styles.marketPhotoPlaceholder}><Text style={styles.marketPhotoPlus}>＋</Text><Text style={styles.marketPhotoPickerText}>사진을 꼭 올려 주세요</Text></View>}
          </TouchableOpacity>
          {photo && <TouchableOpacity onPress={() => setPhoto(null)} disabled={saving}><Text style={styles.marketRemovePhoto}>사진 바꾸기</Text></TouchableOpacity>}
          <Text style={styles.helperText}>개인정보가 보이는 사진은 올리지 마세요. 다른 사용자에게 공개돼요.</Text>
        </Field>
        <Field label="제목"><TextInput style={styles.input} value={title} maxLength={80} onChangeText={setTitle} placeholder="예: 이케아 책상 스탠드" placeholderTextColor={COLORS.placeholder} /></Field>
        <Field label="가격"><TextInput style={styles.input} value={priceText} maxLength={30} onChangeText={setPriceText} placeholder="예: 80 DKK, 20유로, 무료나눔" placeholderTextColor={COLORS.placeholder} /></Field>
        <Field label="종류"><View style={[styles.filterRowWrap, { marginTop: 0 }]}>{MARKET_CATEGORIES.map((item) => <ChoiceChip key={item} label={item} active={category === item} onPress={() => setCategory(item)} />)}</View></Field>
        <Field label="설명"><TextInput style={styles.textArea} multiline maxLength={2000} value={description} onChangeText={setDescription} placeholder="물건 상태와 거래할 수 있는 시간을 적어 주세요." placeholderTextColor={COLORS.placeholder} /></Field>
        <Field label="거래할 장소 (필수)">
          <TextInput style={styles.input} value={placeName} maxLength={60} onChangeText={setPlaceName} placeholder="예: DCU 정문, 안암역 2번 출구" placeholderTextColor={COLORS.placeholder} />
          <Text style={[styles.helperText, { marginTop: 10 }]}>{spotChosen ? '정했어요. 다른 곳을 누르면 바꿀 수 있어요.' : '지도를 눌러 만날 곳에 핀을 꽂아 주세요.'} 집 주소 말고 역이나 학교처럼 사람이 많은 곳을 추천해요.</Text>
          <PlaceMap lat={spot.lat} lng={spot.lng} height={220} onPick={(next) => { setSpot(next); setSpotChosen(true); }} />
        </Field>
        <View style={styles.marketHandoffBlock}>
          <Text style={styles.profileSectionTitle}>교환학생 인계 정보 (선택)</Text>
          <Text style={styles.helperText}>귀국하는 학생과 입국하는 학생이 미리 거래할 수 있도록 알려주세요.</Text>
          <Field label="인계 가능일"><TextInput style={styles.input} value={handoffDateText} maxLength={10} onChangeText={setHandoffDateText} placeholder="예: 2027-06-15" placeholderTextColor={COLORS.placeholder} /></Field>
          <Field label="인계 방법"><TextInput style={styles.textAreaSmall} multiline value={handoffNote} maxLength={250} onChangeText={setHandoffNote} placeholder="예: 기숙사 정문에서 직접 전달" placeholderTextColor={COLORS.placeholder} /></Field>
          <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: canHold }}
            style={styles.marketHoldRow} onPress={() => setCanHold((v) => !v)}>
            <Text style={styles.marketHoldCheck}>{canHold ? '☑' : '□'}</Text>
            <View style={{ flex: 1 }}><Text style={styles.marketHoldTitle}>일정 조율·보관 가능</Text><Text style={styles.helperText}>인계 날짜를 협의할 수 있어요.</Text></View>
          </TouchableOpacity>
        </View>
        {!!error && <Text style={styles.inlineError}>{error}</Text>}
        <PrimaryButton disabled={saving || picking} dimmed={missing.length > 0} label={saving ? '올리는 중...' : '올리기'} onPress={submit} />
      </ScrollView>
    </Screen>
  );
}

function ListingDetailScreen({ listing, area, isMine, verification, onBack, onChat, onSeller, onVerify, onChangeStatus, onDelete }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!listing) return <Screen><TopHeader title="중고거래" onBack={onBack} backLabel="‹ 목록" /><View style={styles.emptyState}><Text style={styles.emptyTitle}>물건을 찾을 수 없어요</Text></View></Screen>;

  async function run(action) {
    if (busy) return;
    setError('');
    setBusy(true);
    try { await action(); }
    catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }
  const confirmDelete = () => Alert.alert('물건 삭제', '이 물건과 거래 대화가 모두 지워져요. 되돌릴 수 없어요.', [
    { text: '취소', style: 'cancel' },
    { text: '삭제', style: 'destructive', onPress: () => run(() => onDelete(listing.id)) },
  ]);

  const verified = verification?.status === 'verified';
  const km = listingDistance(area, listing);
  const hasPlace = listing.placeLat != null && listing.placeLng != null;
  const seller = (
    <View style={styles.detailSeller}>
      <Avatar userId={listing.sellerId} name={listing.sellerNickname} />
      <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={styles.sellerName}>{listing.sellerNickname}</Text><Text numberOfLines={1} style={styles.marketRowMeta}>{[listing.city, listing.country].filter(Boolean).join(' · ') || '파견지 미정'}</Text></View>
      {onSeller && !isMine && <Text style={styles.moreText}>프로필 ›</Text>}
    </View>
  );
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
        {listing.photoUrl ? <Image accessibilityLabel={listing.title + ' 사진'} source={{ uri: listing.photoUrl }} style={styles.detailPhoto} resizeMode="cover" /> : <View style={[styles.detailPhoto, styles.marketRowNoPhoto]}><Text style={styles.postMeta}>사진 없음</Text></View>}
        {onSeller && !isMine ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={`판매자 ${listing.sellerNickname} 프로필`} onPress={onSeller}>{seller}</TouchableOpacity> : seller}
        <View style={styles.detailBody}>
          <Text style={styles.detailTitle}>{listing.title}</Text>
          <View style={[styles.inlineRow, { marginTop: 8 }]}>{listing.status !== 'selling' && <Text style={styles.reasonBadge}>{LISTING_STATUS[listing.status]}</Text>}<Text style={styles.detailPrice}>{listing.priceText}</Text></View>
          <Text style={styles.detailMeta}>{[listing.category, timeAgo(listing.createdAt)].filter(Boolean).join(' · ')}</Text>
          {!!listing.description && <Text style={styles.detailDescription}>{listing.description}</Text>}
          {(hasPlace || !!listing.placeName) && <View style={styles.detailPlace}>
            <View style={styles.sectionRow}><Text style={styles.profileSectionTitle}>거래 희망 장소</Text>{km != null && <Text style={styles.marketRowMeta}>내 위치에서 {distanceLabel(km)}</Text>}</View>
            <Text style={styles.detailPlaceName}>{listing.placeName}</Text>
            {hasPlace && <PlaceMap lat={listing.placeLat} lng={listing.placeLng} />}
            <Text style={[styles.helperText, { marginTop: 8 }]}>정확한 위치는 채팅에서 다시 확인하세요.</Text>
          </View>}
          {!!(listing.handoffDate || listing.handoffNote || listing.canHold) && <View style={styles.marketHandoffInfo}>
            <Text style={styles.profileSectionTitle}>인계 정보</Text>
            {!!listing.handoffDate && <Text style={styles.marketHandoffLine}>인계 가능일: {listing.handoffDate}</Text>}
            {!!listing.handoffNote && <Text style={styles.marketHandoffLine}>{listing.handoffNote}</Text>}
            {listing.canHold && <Text style={styles.marketHandoffLine}>✓ 날짜 협의·보관 가능</Text>}
          </View>}
          {!!error && <Text style={styles.inlineError}>{error}</Text>}
        </View>
      </ScrollView>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="목록으로" style={styles.detailBack} onPress={onBack}><Text style={styles.detailBackText}>‹</Text></TouchableOpacity>
      <View style={styles.detailBar}>
        {isMine ? <>
          <View style={[styles.filterRowWrap, { marginTop: 0, flex: 1 }]}>{Object.entries(LISTING_STATUS).map(([key, label]) => <ChoiceChip key={key} label={label} active={listing.status === key} onPress={() => run(() => onChangeStatus(listing.id, key))} />)}</View>
          <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.checkDelete} onPress={confirmDelete}><Text style={styles.checkDeleteText}>삭제</Text></TouchableOpacity>
        </> : <TouchableOpacity accessibilityRole="button" disabled={busy || (verified && listing.status === 'sold')} style={[styles.detailChat, (busy || (verified && listing.status === 'sold')) && styles.saveButtonDisabled]} onPress={verified ? () => run(() => onChat(listing)) : onVerify}>
          <Text style={styles.detailChatText}>{!verified ? '대학 인증하고 채팅하기' : listing.status === 'sold' ? '판매 완료된 물건이에요' : busy ? '여는 중...' : '채팅하기'}</Text>
        </TouchableOpacity>}
      </View>
    </Screen>
  );
}

function ChatListScreen({ chats, onLoad, onBack, onOpen }) {
  const [error, setError] = useState('');
  useEffect(() => { onLoad().catch((e) => setError(friendlyError(e))); }, []);
  return (
    <Screen><TopHeader title="내 대화" onBack={onBack} backLabel="‹ 목록" /><ScrollView contentContainerStyle={styles.postDetailContent}>
      {!!error && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>대화를 불러오지 못했어요</Text><Text style={styles.noticeBody}>{error}</Text></View>}
      {!error && chats.length === 0 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>아직 대화가 없어요</Text><Text style={styles.noticeBody}>마음에 드는 물건에서 판매자에게 말을 걸어 보세요.</Text></View>}
      {chats.map((chat) => <TouchableOpacity key={chat.id} style={styles.communityPost} onPress={() => onOpen(chat)}>
        <Text style={styles.postCategory}>{chat.role}</Text>
        <Text style={styles.postTitle}>{chat.listingTitle}</Text>
        <Text style={styles.postMeta}>{chat.otherNickname}</Text>
      </TouchableOpacity>)}
    </ScrollView></Screen>
  );
}

function ChatScreen({ chat, userId, listing = null, onListing, quickReplies = null, onPerson, note = '', noteAction = null, onLoad, onSend, onBack, onLeave, onReport, onBlock, onLoadBlocked, onUnblock, showSender = false, backLabel = '‹ 대화' }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [moderationTarget, setModerationTarget] = useState(null);
  const [showBlockList, setShowBlockList] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [moderationNotice, setModerationNotice] = useState('');
  const scrollRef = useRef(null);
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;

  async function refresh() {
    try { setMessages(await onLoadRef.current(chat.id)); setError(''); }
    catch (e) { setError(friendlyError(e)); }
  }

  useEffect(() => {
    setModerationTarget(null);
    setShowBlockList(false);
    setModerationNotice('');
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [chat.id]);

  async function send(quick) {
    const body = (typeof quick === 'string' ? quick : text).trim();
    if (!body) return;
    setSending(true);
    try { await onSend(chat.id, body); if (typeof quick !== 'string') setText(''); await refresh(); }
    catch (e) { setError(friendlyError(e)); }
    finally { setSending(false); }
  }

  async function openBlockedUsers() {
    setModerationTarget(null);
    setShowBlockList(true);
    try {
      setBlockedUsers(await onLoadBlocked());
    } catch (e) {
      setShowBlockList(false);
      setError(friendlyError(e));
    }
  }

  async function reportMessage(message, reason) {
    await onReport(message, reason);
    setModerationNotice('신고가 접수됐어요.');
  }

  async function blockMessage(message) {
    await onBlock(message);
    await refresh();
    setModerationNotice('사용자를 차단했어요. 차단 목록에서 해제할 수 있어요.');
  }

  async function unblockMessage(user) {
    await onUnblock(user);
    setBlockedUsers(await onLoadBlocked());
    await refresh();
    setModerationNotice('차단을 해제했어요.');
  }

  return (
    <Screen><TopHeader title={chat.otherNickname} onBack={onBack} backLabel={backLabel} />
      {listing && <TouchableOpacity accessibilityRole="button" accessibilityLabel={listing.title + ' 물건 보기'} style={styles.chatItem} onPress={onListing}>
        {!!listing.photoUrl && <Image source={{ uri: listing.photoUrl }} style={styles.chatItemPhoto} resizeMode="cover" />}
        <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={styles.chatItemTitle}><Text style={styles.chatItemStatus}>{LISTING_STATUS[listing.status]} </Text>{listing.title}</Text><Text numberOfLines={1} style={styles.marketRowPrice}>{listing.priceText}</Text></View>
      </TouchableOpacity>}
      {!!chat.listingTitle && <Text style={styles.chatListing} numberOfLines={1}>{chat.listingTitle}</Text>}
      {!!note && <View style={styles.chatNote}><Text style={styles.chatNoteText}>{note}</Text>{noteAction && <TouchableOpacity accessibilityRole="button" onPress={noteAction.onPress}><Text style={styles.moreText}>{noteAction.label}</Text></TouchableOpacity>}</View>}
      {onLeave && <TouchableOpacity style={styles.chatLeave} onPress={() => onLeave().catch((e) => setError(friendlyError(e)))}><Text style={styles.chatLeaveText}>방 나가기</Text></TouchableOpacity>}
      {onLoadBlocked && <TouchableOpacity style={styles.chatLeave} onPress={openBlockedUsers}><Text style={styles.chatLeaveText}>차단 목록 관리</Text></TouchableOpacity>}
      {!!moderationNotice && <Text style={[styles.chatLeaveText, { marginHorizontal: 20, marginVertical: 6 }]}>{moderationNotice}</Text>}
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.chatContent} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
        {quickReplies && <Text style={styles.chatSafety}>대화는 교환점 채팅에서 하는 게 가장 안전해요.{'\n'}다른 메신저로 옮기자거나 먼저 돈을 보내라고 하면 조심하세요.</Text>}
        {messages.length === 0 && !quickReplies && <Text style={styles.emptyBody}>첫 메시지를 보내 보세요.</Text>}
        {messages.map((message) => <View key={message.id} style={[styles.chatBubble, message.senderId === userId && styles.chatBubbleMine]}>{showSender && message.senderId !== userId && (onPerson ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${message.senderNickname} 프로필 보기`} style={styles.chatSenderRow} onPress={() => onPerson(message)}><Avatar userId={message.anonymous ? null : message.personId || (chat.memberChat ? null : message.senderId)} name={message.senderNickname} size={28} /><Text style={styles.chatSender}>{message.senderNickname} ›</Text></TouchableOpacity> : <Text style={styles.chatSender}>{message.senderNickname}</Text>)}<Text style={[styles.chatText, message.senderId === userId && styles.chatTextMine]}>{message.body}</Text>{onReport && message.senderId !== userId && <TouchableOpacity accessibilityRole="button" accessibilityLabel="이 메시지 신고 또는 사용자 차단" style={styles.chatSafetyAction} onPress={() => { setModerationNotice(''); setShowBlockList(false); setModerationTarget(message); }}><Text style={styles.chatSafetyActionText}>신고 · 차단</Text></TouchableOpacity>}</View>)}
      </ScrollView>
      {!!error && <Text style={[styles.inlineError, { marginHorizontal: 20 }]}>{error}</Text>}
      {quickReplies && messages.length === 0 && <View><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.marketChips}>{quickReplies.map((reply) => <ChoiceChip key={reply} label={reply} onPress={() => { if (!sending) send(reply); }} />)}</ScrollView></View>}
      <View style={styles.chatInputRow}>
        <TextInput style={styles.commentInput} value={text} maxLength={1000} onChangeText={setText} placeholder="메시지 입력" placeholderTextColor={COLORS.placeholder} onSubmitEditing={() => send()} />
        <TouchableOpacity disabled={sending || !text.trim()} style={[styles.commentSend, (sending || !text.trim()) && styles.saveButtonDisabled]} onPress={() => send()}><Text style={styles.commentSendText}>전송</Text></TouchableOpacity>
      </View>
      {onReport && <ChatSafetyPanel
        mode={showBlockList ? 'blocks' : moderationTarget ? 'message' : null}
        message={moderationTarget}
        blockedUsers={blockedUsers}
        onClose={() => { setShowBlockList(false); setModerationTarget(null); }}
        onReport={reportMessage}
        onBlock={blockMessage}
        onUnblock={unblockMessage}
      />}
    </Screen>
  );
}

function roomPlace(room) {
  return [room.city, room.country].filter(Boolean).join(' · ') || '지역 무관';
}

function OpenChatListScreen({ rooms, loading, error, preview, place, onRefresh, onBack, onCreate, onOpen }) {
  const countryCode = place?.countryCode || '';
  const [scope, setScope] = useState(countryCode ? 'country' : 'all');
  const visible = rooms.filter((room) => scope === 'all' || room.countryCode === countryCode);
  return (
    <Screen><TopHeader title="오픈채팅" onBack={onBack} /><ScrollView contentContainerStyle={styles.communityContent} showsVerticalScrollIndicator={false}>
      {preview && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>가상 데이터 미리보기</Text><Text style={styles.noticeBody}>아래 방은 화면 확인용 샘플이에요.</Text></View>}
      <View style={styles.marketActions}>
        <TouchableOpacity style={styles.writeButton} onPress={onCreate}><Text style={styles.writeButtonText}>방 만들기</Text></TouchableOpacity>
        {onRefresh && <TouchableOpacity style={styles.filterChip} onPress={onRefresh}><Text style={styles.filterChipText}>↻ 새로고침</Text></TouchableOpacity>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {!!countryCode && <ChoiceChip label={place.country || '내 나라'} active={scope === 'country'} onPress={() => setScope('country')} />}
        <ChoiceChip label="전체 나라" active={scope === 'all'} onPress={() => setScope('all')} />
      </ScrollView>
      {!!error && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>방 목록을 불러오지 못했어요</Text><Text style={styles.noticeBody}>{error}</Text></View>}
      {loading && <ActivityIndicator style={{ marginBottom: 16 }} color={COLORS.accentText} />}
      {!error && !loading && visible.length === 0 && <View style={styles.noticeBox}><Text style={styles.noticeTitle}>아직 만들어진 방이 없어요</Text><Text style={styles.noticeBody}>다른 나라를 보거나 첫 방을 만들어 보세요.</Text></View>}
      {visible.map((room) => <TouchableOpacity key={room.id} style={styles.communityPost} onPress={() => onOpen(room)}>
        <View style={styles.inlineRow}><Text style={styles.postCategory}>{roomPlace(room)}</Text>{room.isMember && <Text style={styles.reasonBadge}>입장 중</Text>}</View>
        <Text style={styles.postTitle}>{room.title}</Text>
        {!!room.description && <Text numberOfLines={2} style={styles.postBody}>{room.description}</Text>}
        <Text style={styles.postMeta}>{room.memberCount}명 참여 중</Text>
      </TouchableOpacity>)}
    </ScrollView></Screen>
  );
}

function IdentityChoice({ anonymous, onChange }) {
  return (
    <Field label="이 방에서 쓸 이름">
      <View style={[styles.filterRowWrap, { marginTop: 0, marginBottom: 8 }]}>
        <ChoiceChip label="익명 (프로필 없음)" active={anonymous} onPress={() => onChange(true)} />
        <ChoiceChip label="내 프로필" active={!anonymous} onPress={() => onChange(false)} />
      </View>
      <Text style={styles.helperText}>{anonymous ? "'익명 번호'로만 보이고 닉네임과 사진은 공개되지 않아요. 방에서 언제든 바꿀 수 있어요." : '내 닉네임과 프로필 사진이 다른 참여자에게 보여요. 방에서 언제든 바꿀 수 있어요.'}</Text>
    </Field>
  );
}

function OpenChatIntroScreen({ room, verified, onVerify, onBack, onEnter }) {
  const [anonymous, setAnonymous] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function enter() {
    setError('');
    setBusy(true);
    try { await onEnter(room, anonymous); }
    catch (e) { setError(friendlyError(e)); setBusy(false); }
  }

  return (
    <Screen><TopHeader title="오픈채팅" onBack={onBack} backLabel="‹ 목록" /><ScrollView contentContainerStyle={styles.postDetailContent}>
      <View style={styles.mySection}>
        <Text style={styles.postCategory}>{roomPlace(room)}</Text>
        <Text style={styles.listingDetailTitle}>{room.title}</Text>
        {!!room.description && <Text style={styles.listingDescription}>{room.description}</Text>}
        <Text style={styles.postMeta}>{room.memberCount}명 참여 중</Text>
      </View>
      {verified && <IdentityChoice anonymous={anonymous} onChange={setAnonymous} />}
      {verified
        ? <PrimaryButton disabled={busy} label={busy ? '입장하는 중...' : '입장하기'} onPress={enter} />
        : <VerifyNotice message="방 목록은 누구나 볼 수 있지만, 입장해서 대화하려면 대학 인증이 필요해요." onVerify={onVerify} />}
      {!!error && <Text style={styles.inlineError}>{error}</Text>}
    </ScrollView></Screen>
  );
}

function CreateOpenChatScreen({ onCancel, onSubmit }) {
  const [anonymous, setAnonymous] = useState(true);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    setSaving(true);
    try { await onSubmit({ title: title.trim(), description: description.trim(), anonymous }); }
    catch (e) { setError(friendlyError(e)); setSaving(false); }
  }

  return (
    <Screen><TopHeader title="방 만들기" onBack={onCancel} backLabel="취소" /><ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
      <Field label="방 이름"><TextInput style={styles.input} value={title} maxLength={40} onChangeText={setTitle} placeholder="예: 코펜하겐 교환학생 모여라" placeholderTextColor={COLORS.placeholder} /></Field>
      <Field label="소개 (선택)"><TextInput style={styles.textAreaSmall} multiline maxLength={200} value={description} onChangeText={setDescription} placeholder="어떤 이야기를 나누는 방인가요?" placeholderTextColor={COLORS.placeholder} /></Field>
      <IdentityChoice anonymous={anonymous} onChange={setAnonymous} />
      <Text style={[styles.helperText, { marginTop: 10 }]}>나라와 도시는 내 파견 정보에서 자동으로 표시돼요.</Text>
      {!!error && <Text style={styles.inlineError}>{error}</Text>}
      <PrimaryButton disabled={title.trim().length < 2 || saving} label={saving ? '만드는 중...' : '만들고 입장하기'} onPress={submit} />
    </ScrollView></Screen>
  );
}

function VerifyNotice({ message, onVerify }) {
  return (
    <View style={styles.mySection}>
      <Text style={styles.profileSectionTitle}>대학 인증이 필요해요</Text>
      <Text style={styles.helperText}>{message}</Text>
      <TouchableOpacity style={styles.formSubmit} onPress={onVerify}><Text style={styles.formSubmitText}>대학 인증하러 가기</Text></TouchableOpacity>
    </View>
  );
}

function VerifyGateScreen({ title, message, onBack, onVerify }) {
  return (
    <Screen><TopHeader title={title} onBack={onBack} backLabel="‹ 목록" /><ScrollView contentContainerStyle={styles.formContent}>
      <VerifyNotice message={message} onVerify={onVerify} />
    </ScrollView></Screen>
  );
}

function ChoiceChip({ label, active, onPress }) { return <TouchableOpacity style={[styles.filterChip, active && styles.filterChipActive]} onPress={onPress}><Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</Text></TouchableOpacity>; }

function Screen({ children }) { return <SafeAreaView style={styles.screen}><StatusBar barStyle={getThemeMode() === 'light' ? 'dark-content' : 'light-content'} />{children}</SafeAreaView>; }
function TopHeader({ title, onBack, backLabel = '‹ 홈' }) { return <View style={styles.findHeader}><TouchableOpacity onPress={onBack}><Text style={styles.cancelText}>{backLabel}</Text></TouchableOpacity><Text style={styles.formTitle}>{title}</Text><View style={{ width: 48 }} /></View>; }
function PrimaryButton({ label, onPress, disabled = false, dimmed = false }) { return <TouchableOpacity disabled={disabled} style={[styles.saveButton, (disabled || dimmed) && styles.saveButtonDisabled]} onPress={onPress}><Text style={styles.saveButtonText}>{label}</Text></TouchableOpacity>; }
function SecondaryButton({ label, onPress }) { return <TouchableOpacity style={styles.secondaryButton} onPress={onPress}><Text style={styles.secondaryButtonText}>{label}</Text></TouchableOpacity>; }
function Field({ label, children }) { return <View style={{ marginTop: 14 }}><Text style={styles.fieldLabel}>{label}</Text>{children}</View>; }
function ProfileSection({ title, children }) { return <View style={styles.profileSection}><Text style={styles.profileSectionTitle}>{title}</Text>{children}</View>; }
function TagList({ items, filled = false }) { return <View style={styles.interestWrap}>{items.map((item) => <View key={item} style={filled ? styles.interestChip : styles.styleChip}><Text style={filled ? styles.interestChipText : styles.styleChipText}>{item}</Text></View>)}</View>; }
// Small plane that keeps crossing the top of the start screen.
function FlyingPlane() {
  const { width } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(progress, { toValue: 1, duration: 11000, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }));
    loop.start();
    return () => loop.stop();
  }, [progress]);
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-70, width + 20] });
  const translateY = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [30, 0, 16] });
  return <Animated.Image accessible={false} source={require('./assets/plane.png')} resizeMode="contain" style={[styles.introPlane, { transform: [{ translateX }, { translateY }, { rotate: '-6deg' }] }]} />;
}

function ProfileRow({ label, value }) { return <View style={styles.profileRow}><Text style={styles.profileRowLabel}>{label}</Text><Text style={styles.profileRowValue}>{value}</Text></View>; }
function QuickCard({ icon, title, subtitle, onPress, wide = false }) { return <TouchableOpacity activeOpacity={0.82} style={[styles.quickCard, wide && styles.quickCardWide]} onPress={onPress}><View style={styles.quickIconWrap}><Text style={styles.quickIcon}>{icon}</Text></View><Text style={styles.quickTitle}>{title}</Text><Text style={styles.quickSubtitle}>{subtitle}</Text></TouchableOpacity>; }
const ICONS = {
  plane: require('./assets/icons/plane.png'), pin: require('./assets/icons/pin.png'), check: require('./assets/icons/check.png'),
  hash: require('./assets/icons/hash.png'), bag: require('./assets/icons/bag.png'), friends: require('./assets/icons/friends.png'),
  faq: require('./assets/icons/faq.png'), search: require('./assets/icons/search.png'), user: require('./assets/icons/user.png'),
  home: require('./assets/icons/home.png'), chat: require('./assets/icons/chat.png'), board: require('./assets/icons/board.png'),
};
function IconButton({ icon, label, onPress }) { return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} style={styles.iconButton} onPress={onPress}><Image source={icon} tintColor={COLORS.text} style={styles.iconButtonImage} /></TouchableOpacity>; }
function Shortcut({ icon, label, badge = 0, onPress }) { return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label.replace('\n', ' ') + (badge ? `, 새 요청 ${badge}개` : '')} activeOpacity={0.8} style={styles.shortcut} onPress={onPress}><View style={styles.shortcutCircle}><Image source={icon} tintColor={COLORS.text} style={styles.shortcutIcon} />{badge > 0 && <View style={styles.shortcutBadge}><Text style={styles.navBadgeText}>{badge > 99 ? '99+' : badge}</Text></View>}</View><Text style={styles.shortcutLabel}>{label}</Text></TouchableOpacity>; }
function BottomNav({ active, onHome, onFind, onChat, unread = 0, onCommunity, onMy }) { return <View style={styles.bottomNav}><NavItem label="홈" icon={ICONS.home} active={active === 'home'} onPress={onHome} /><NavItem label="찾기" icon={ICONS.search} active={active === 'find'} onPress={onFind} /><NavItem label="채팅" icon={ICONS.chat} badge={unread} active={active === 'chat'} onPress={onChat} /><NavItem label="게시판" icon={ICONS.board} active={active === 'community'} onPress={onCommunity} /><NavItem label="마이" icon={ICONS.user} active={active === 'my'} onPress={onMy} /></View>; }
function NavItem({ label, icon, active, badge = 0, onPress }) { return <TouchableOpacity accessibilityRole="button" accessibilityLabel={badge ? `${label}, 안 읽은 대화 ${badge}개` : label} style={styles.navItem} onPress={onPress}>{badge > 0 && <View style={styles.navBadge}><Text style={styles.navBadgeText}>{badge > 99 ? '99+' : badge}</Text></View>}<Image source={icon} tintColor={active ? COLORS.text : COLORS.muted} style={styles.navIconImage} /><Text style={[styles.navLabel, active && styles.navActive]}>{label}</Text></TouchableOpacity>; }

function interestLabel(interest) {
  return [interest.region, interest.universityName].filter(Boolean).join(' · ');
}

function displayDate(iso) {
  return iso ? iso.replace(/-/g, '.') : '';
}

function toIsoDate(text) {
  const match = text.trim().match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

function parseSemester(value) { const match = typeof value === 'string' ? value.match(/^(\d{4})년\s(.+)$/) : null; const parsedYear = Number(match?.[1]); const parsedTerm = match?.[2]; return { year: YEARS.includes(parsedYear) ? parsedYear : 2027, term: TERMS.includes(parsedTerm) ? parsedTerm : '1학기' }; }
function getMatchReason(user, exchangeInfo) { if (user.universityId === exchangeInfo.universityId) return '같은 대학'; if (user.city?.toLowerCase() === exchangeInfo.city?.toLowerCase()) return '같은 도시'; if (user.distanceKm != null && user.distanceKm <= 30) return '약 ' + Math.round(user.distanceKm) + 'km'; return '같은 국가'; }
function splitTags(value) { return value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 8); }

const styles = themedStyles(() => ({
  introScreen: { flex: 1, backgroundColor: COLORS.background },
  introInner: { flex: 1, paddingHorizontal: 28, paddingBottom: 40 },
  introLogo: { width: 260, height: 260, marginBottom: 4 },
  introPlane: { position: 'absolute', top: 64, left: 0, width: 60, height: 30 },
  brandDot: { color: COLORS.accent },
  introContent: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 46, fontWeight: '800', color: COLORS.text, letterSpacing: -1.5, marginTop: 6 },
  tagline: { marginTop: 16, fontSize: 18, fontWeight: '600', color: COLORS.text, textAlign: 'center' },
  caption: { marginTop: 10, fontSize: 14, lineHeight: 21, color: COLORS.subtext, textAlign: 'center' },
  startButton: { height: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.accent, borderWidth: 1, borderColor: COLORS.accent, borderRadius: 18 },
  startButtonText: { color: COLORS.onAccent, fontSize: 17, fontWeight: '700' },
  // White at the top fading to light gray; cards and the tab bar stay white on top of it.
  screen: { flex: 1, backgroundColor: COLORS.background, [Platform.OS === 'web' ? 'backgroundImage' : 'experimental_backgroundImage']: `linear-gradient(180deg, ${COLORS.background} 0%, ${COLORS.background} 28%, ${COLORS.backgroundEnd} 100%)` },
  scrollContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 88 },
  header: { marginBottom: 22 },
  miniBrand: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 5 },
  hello: { fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.8 },
  destinationCard: { padding: 18, marginBottom: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16 },
  cardEyebrow: { color: COLORS.accentText, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginBottom: 10 },
  cardEyebrowDark: { color: COLORS.accentText, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, marginBottom: 8 },
  destinationCompact: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  destinationTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', lineHeight: 26 },
  destinationBody: { color: COLORS.subtext, marginTop: 10, fontSize: 14, lineHeight: 21 },
  registerButton: { alignSelf: 'flex-start', marginTop: 18, backgroundColor: COLORS.accent, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 14 },
  registerButtonText: { color: COLORS.onAccent, fontSize: 13, fontWeight: '800' },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 14, marginBottom: 30 },
  quickCard: { width: '48.5%', minHeight: 142, padding: 16, marginBottom: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 20 },
  quickIconWrap: { width: 38, height: 38, borderRadius: 13, backgroundColor: COLORS.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  quickIcon: { color: COLORS.accentText, fontSize: 18, fontWeight: '700' },
  quickTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800', marginBottom: 5 },
  quickSubtitle: { color: COLORS.subtext, fontSize: 12, lineHeight: 17 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  moreText: { color: COLORS.accentText, fontSize: 12, fontWeight: '700' },
  postCard: { padding: 17, marginBottom: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18 },
  postBadge: { alignSelf: 'flex-start', color: COLORS.accentText, backgroundColor: COLORS.accentSoft, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, fontSize: 11, fontWeight: '800', marginBottom: 10 },
  postTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800', lineHeight: 21 },
  postMeta: { marginTop: 7, color: COLORS.subtext, fontSize: 11 },
  bottomNav: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: COLORS.surface, borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, borderColor: COLORS.line, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  navIconImage: { width: 24, height: 24 },
  homeTop: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 16 },
  homeTopSub: { color: COLORS.subtext, fontSize: 12, fontWeight: '600', marginBottom: 2 },
  homeBrand: { fontSize: 24, fontWeight: '900', color: COLORS.text, letterSpacing: -0.8 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  iconButtonImage: { width: 24, height: 24 },
  shortcutScroll: { marginHorizontal: -16, marginBottom: 18, flexGrow: 0 },
  shortcutRow: { paddingHorizontal: 16, gap: 8 },
  shortcut: { width: 62, alignItems: 'center' },
  shortcutCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  shortcutIcon: { width: 22, height: 22 },
  shortcutLabel: { color: COLORS.text, fontSize: 11, fontWeight: '600', textAlign: 'center', lineHeight: 14 },
  shortcutBadge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: COLORS.error, alignItems: 'center', justifyContent: 'center' },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  navIcon: { color: COLORS.muted, fontSize: 19, fontWeight: '700' },
  navLabel: { color: COLORS.muted, fontSize: 10, fontWeight: '600' },
  navActive: { color: COLORS.text, fontWeight: '800' },
  formContent: { paddingTop: 12, paddingHorizontal: 20, paddingBottom: 40 },
  findHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
  formTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  cancelText: { fontSize: 15, color: COLORS.accentText, fontWeight: '700' },
  fieldWrap: { marginBottom: 22 },
  fieldLabel: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  helperText: { color: COLORS.subtext, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  input: { height: 52, backgroundColor: COLORS.input, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, paddingHorizontal: 15, fontSize: 15, color: COLORS.text },
  textArea: { minHeight: 170, backgroundColor: COLORS.input, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, padding: 15, fontSize: 15, color: COLORS.text },
  textAreaSmall: { minHeight: 88, backgroundColor: COLORS.input, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, padding: 15, fontSize: 15, color: COLORS.text },
  searchStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  searchStatusText: { color: COLORS.subtext, fontSize: 12 },
  searchError: { color: COLORS.error, fontSize: 12, marginTop: 8 },
  searchResultsBox: { marginTop: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, overflow: 'hidden' },
  searchResultItem: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  searchResultName: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  searchResultLocation: { marginTop: 4, color: COLORS.subtext, fontSize: 12 },
  selectedSchoolCard: { marginTop: 10, padding: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14 },
  selectedSchoolLabel: { color: COLORS.accentText, fontSize: 11, fontWeight: '800', marginBottom: 5 },
  selectedSchoolName: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  selectedSchoolLocation: { color: COLORS.subtext, fontSize: 12, marginTop: 5 },
  selectedSchoolId: { color: COLORS.subtext, fontSize: 10, marginTop: 7 },
  wheelRow: { flexDirection: 'row', gap: 12 },
  wheelContainer: { flex: 1, height: WHEEL_ITEM_HEIGHT * 3, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16, backgroundColor: COLORS.surface, overflow: 'hidden' },
  wheel: { flex: 1 },
  wheelContent: { paddingVertical: WHEEL_ITEM_HEIGHT },
  wheelHighlight: { position: 'absolute', left: 6, right: 6, top: WHEEL_ITEM_HEIGHT, height: WHEEL_ITEM_HEIGHT, borderRadius: 10, backgroundColor: COLORS.accentSoft },
  wheelItem: { height: WHEEL_ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  wheelText: { color: COLORS.muted, fontSize: 14, fontWeight: '600' },
  wheelTextSelected: { color: COLORS.accentText, fontSize: 16, fontWeight: '800' },
  semesterPreview: { marginTop: 10, textAlign: 'center', color: COLORS.accentText, fontSize: 13, fontWeight: '800' },
  saveButton: { marginTop: 16, marginBottom: 12, height: 54, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.accent, borderWidth: 1, borderColor: COLORS.accent, borderRadius: 16 },
  saveButtonDisabled: { opacity: 0.35 },
  saveButtonText: { color: COLORS.onAccent, fontSize: 16, fontWeight: '800' },
  secondaryButton: { marginTop: 14, height: 48, borderRadius: 14, borderWidth: 1, borderColor: COLORS.accentText, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
  secondaryButtonText: { color: COLORS.accentText, fontSize: 14, fontWeight: '800' },
  findContent: { paddingTop: 6, paddingHorizontal: 20, paddingBottom: 96 },
  matchSummary: { padding: 16, marginBottom: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18 },
  matchSummaryTitle: { color: COLORS.accentText, fontSize: 16, fontWeight: '800' },
  matchSummaryMeta: { color: COLORS.subtext, fontSize: 12, marginTop: 6 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  filterChip: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.surface },
  filterChipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  filterChipText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  filterChipTextActive: { color: COLORS.onAccent },
  noticeBox: { padding: 13, marginBottom: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 15 },
  noticeTitle: { color: COLORS.text, fontSize: 13, fontWeight: '800' },
  noticeBody: { color: COLORS.subtext, fontSize: 11, lineHeight: 17, marginTop: 4 },
  resultCount: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  studentCard: { flexDirection: 'row', alignItems: 'center', padding: 14, marginBottom: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18 },
  studentInfo: { flex: 1 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  studentName: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  reasonBadge: { backgroundColor: COLORS.accentSoft, color: COLORS.accentText, fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  homeUniversity: { color: COLORS.accentText, fontSize: 11, fontWeight: '700', marginTop: 6 },
  studentIntro: { color: COLORS.text, fontSize: 12, marginTop: 7, lineHeight: 18 },
  miniInterestWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 6 },
  miniInterest: { color: COLORS.accentText, fontSize: 11, fontWeight: '700' },
  studentMeta: { color: COLORS.subtext, fontSize: 10, marginTop: 7 },
  studentArrow: { color: COLORS.subtext, fontSize: 24, marginLeft: 8 },
  emptyState: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  emptyBody: { color: COLORS.subtext, fontSize: 13, lineHeight: 20, marginTop: 8 },
  prototypeNote: { color: COLORS.subtext, fontSize: 11, lineHeight: 17, marginTop: 10, textAlign: 'center' },
  profileContent: { paddingTop: 6, paddingHorizontal: 20, paddingBottom: 40 },
  profileHero: { alignItems: 'center', paddingVertical: 14, marginBottom: 12 },
  profileName: { color: COLORS.text, fontSize: 27, fontWeight: '800' },
  profilePrivacy: { marginTop: 5, color: COLORS.subtext, fontSize: 12 },
  profileIntro: { marginTop: 12, color: COLORS.text, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  profileSection: { padding: 16, marginBottom: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18 },
  profileSectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
  profileRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.line },
  profileRowLabel: { color: COLORS.subtext, fontSize: 12, width: 70 },
  profileRowValue: { color: COLORS.text, fontSize: 12, fontWeight: '700', flex: 1, textAlign: 'right' },
  interestWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  interestChip: { backgroundColor: COLORS.accentSoft, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 },
  interestChipText: { color: COLORS.accentText, fontSize: 12, fontWeight: '700' },
  styleChip: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 },
  styleChipText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  privacyNotice: { padding: 14, marginTop: 14, marginBottom: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16 },
  privacyNoticeTitle: { color: COLORS.accentText, fontSize: 13, fontWeight: '800' },
  privacyNoticeBody: { color: COLORS.subtext, fontSize: 11, lineHeight: 17, marginTop: 6 },
  profileActionRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  profileActionButton: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 15 },
  profileActionButtonDone: { backgroundColor: COLORS.accentSoft },
  profileActionText: { color: COLORS.accentText, fontSize: 15, fontWeight: '800' },
  profileMessageButton: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.accent, borderWidth: 1, borderColor: COLORS.accent, borderRadius: 15 },
  profileMessageButtonText: { color: COLORS.onAccent, fontSize: 15, fontWeight: '800' },
  communityHomeTerm: { color: COLORS.accentText, fontSize: 12, fontWeight: '800', marginTop: 4, marginBottom: 16 },
  boardBrowseHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 14, gap: 10 },
  communityBrowseTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  communityBrowseSub: { color: COLORS.subtext, fontSize: 11, marginTop: 4 },
  communitySortActions: { flexDirection: 'row', alignItems: 'center' },
  communitySortText: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  communitySortTextActive: { color: COLORS.accentText },
  communityFeedCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16, paddingHorizontal: 14, marginBottom: 18, overflow: 'hidden' },
  communityHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  pageTitle: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  writeButton: { backgroundColor: COLORS.accent, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  writeButtonText: { color: COLORS.onAccent, fontSize: 12, fontWeight: '800' },
  communityContent: { paddingTop: 6, paddingHorizontal: 20, paddingBottom: 110 },
  anonymousBanner: { padding: 15, marginBottom: 16, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18 },
  anonymousTitle: { color: COLORS.accentText, fontSize: 14, fontWeight: '800' },
  anonymousBody: { color: COLORS.subtext, fontSize: 11, lineHeight: 17, marginTop: 5 },
  communityPost: { padding: 16, marginBottom: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 17 },
  postCategory: { color: COLORS.accentText, fontSize: 11, fontWeight: '800' },
  postTime: { color: COLORS.subtext, fontSize: 10 },
  postBody: { color: COLORS.subtext, fontSize: 12, lineHeight: 18, marginTop: 7 },
  postDetailContent: { paddingTop: 6, paddingHorizontal: 20, paddingBottom: 40 },
  postDetailTitle: { color: COLORS.text, fontSize: 23, fontWeight: '800', lineHeight: 31, marginTop: 8 },
  postDetailMeta: { color: COLORS.subtext, fontSize: 11, marginTop: 8 },
  postDetailBody: { color: COLORS.text, fontSize: 15, lineHeight: 24, marginTop: 24, marginBottom: 30 },
  commentHeader: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
  commentCard: { padding: 13, marginBottom: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14 },
  commentAuthor: { color: COLORS.accentText, fontSize: 11, fontWeight: '800', marginBottom: 5 },
  commentText: { color: COLORS.text, fontSize: 13, lineHeight: 19 },
  commentInputRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  commentInput: { flex: 1, height: 48, borderRadius: 14, backgroundColor: COLORS.input, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 13, color: COLORS.text },
  commentSend: { width: 64, borderRadius: 14, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  commentSendText: { color: COLORS.onAccent, fontSize: 12, fontWeight: '800' },
  checkinContent: { paddingTop: 6, paddingHorizontal: 20, paddingBottom: 40 },
  roomCard: { padding: 16, marginBottom: 26, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18 },
  roomTitle: { color: COLORS.accentText, fontSize: 18, fontWeight: '800', lineHeight: 25 },
  roomMeta: { color: COLORS.subtext, fontSize: 11, marginTop: 6 },
  checkinLabel: { color: COLORS.accentText, fontSize: 12, fontWeight: '800' },
  checkinQuestion: { color: COLORS.text, fontSize: 24, fontWeight: '800', lineHeight: 33, marginTop: 8 },
  checkinGuide: { color: COLORS.subtext, fontSize: 12, lineHeight: 18, marginTop: 8, marginBottom: 18 },
  myAnswer: { padding: 14, marginBottom: 22, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 15 },
  myAnswerLabel: { color: COLORS.subtext, fontSize: 10, fontWeight: '700' },
  myAnswerText: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginTop: 5 },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 13 },
  answerLabel: { width: 78, color: COLORS.text, fontSize: 11, fontWeight: '700' },
  answerBarTrack: { flex: 1, height: 9, backgroundColor: COLORS.line, borderRadius: 999, overflow: 'hidden' },
  answerBarFill: { height: 9, backgroundColor: COLORS.accent, borderRadius: 999 },
  answerCount: { width: 30, textAlign: 'right', color: COLORS.subtext, fontSize: 10 },
  roomMessage: { padding: 13, marginTop: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14 },
  checklistContent: { paddingTop: 6, paddingHorizontal: 20, paddingBottom: 40 },
  progressCard: { padding: 18, marginBottom: 22, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 19 },
  progressTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  progressTrack: { height: 9, backgroundColor: COLORS.line, borderRadius: 999, overflow: 'hidden', marginTop: 14 },
  progressFill: { height: 9, backgroundColor: COLORS.accent, borderRadius: 999 },
  checkGroup: { color: COLORS.text, fontSize: 15, fontWeight: '800', marginTop: 16, marginBottom: 8 },
  avatarPicker: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 4 },
  chatSenderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  marketTop: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  marketBack: { width: 36, height: 44, justifyContent: 'center' },
  marketBackText: { color: COLORS.text, fontSize: 30, lineHeight: 34 },
  marketAreaButton: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  marketAreaText: { color: COLORS.text, fontSize: 20, fontWeight: '800', flexShrink: 1 },
  marketIcon: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  marketIconText: { color: COLORS.text, fontSize: 20 },
  marketChips: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  marketChipLine: { width: 1, height: 20, backgroundColor: COLORS.line },
  marketList: { paddingHorizontal: 16, paddingBottom: 120 },
  marketRow: { flexDirection: 'row', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  marketRowPhoto: { width: 112, height: 112, borderRadius: 12, backgroundColor: COLORS.surface },
  marketRowNoPhoto: { alignItems: 'center', justifyContent: 'center' },
  marketRowBody: { flex: 1, minWidth: 0 },
  marketRowTitle: { color: COLORS.text, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  marketRowMeta: { color: COLORS.subtext, fontSize: 12, marginTop: 4, marginBottom: 4 },
  marketRowPrice: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  marketRowSeller: { color: COLORS.muted, fontSize: 11, marginTop: 6 },
  marketFab: { position: 'absolute', right: 18, bottom: 26, paddingHorizontal: 20, height: 52, borderRadius: 26, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  marketFabText: { color: COLORS.onAccent, fontSize: 16, fontWeight: '800' },
  detailContent: { paddingBottom: 110 },
  detailPhoto: { width: '100%', aspectRatio: 1, maxHeight: 520, backgroundColor: COLORS.surface },
  detailBack: { position: 'absolute', left: 14, top: 14, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  detailBackText: { color: '#FFFFFF', fontSize: 28, lineHeight: 32 },
  detailSeller: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 18, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  detailBody: { paddingHorizontal: 18, paddingTop: 20 },
  detailTitle: { color: COLORS.text, fontSize: 21, lineHeight: 28, fontWeight: '800' },
  detailPrice: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  detailMeta: { color: COLORS.subtext, fontSize: 13, marginTop: 8 },
  detailDescription: { color: COLORS.text, fontSize: 15, lineHeight: 24, marginTop: 20 },
  detailPlace: { marginTop: 28 },
  detailPlaceName: { color: COLORS.text, fontSize: 14, fontWeight: '700', marginBottom: 10 },
  detailBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 18, backgroundColor: COLORS.background, borderTopWidth: 1, borderTopColor: COLORS.line },
  detailChat: { flex: 1, height: 54, borderRadius: 14, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  detailChatText: { color: COLORS.onAccent, fontSize: 16, fontWeight: '800' },
  chatItem: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  chatItemPhoto: { width: 46, height: 46, borderRadius: 10, backgroundColor: COLORS.surface },
  chatItemTitle: { color: COLORS.subtext, fontSize: 13, marginBottom: 3 },
  chatItemStatus: { color: COLORS.text, fontWeight: '800' },
  chatSafety: { color: COLORS.muted, fontSize: 12, lineHeight: 19, textAlign: 'center', marginVertical: 18 },
  chatTabContent: { paddingHorizontal: 16, paddingBottom: 110 },
  chatRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  chatRowBody: { flex: 1, minWidth: 0 },
  chatRowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chatRowTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  chatRowCount: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  chatRowTag: { color: COLORS.muted, fontSize: 11, flexShrink: 1 },
  chatRowPreview: { color: COLORS.subtext, fontSize: 13, marginTop: 4 },
  chatRowPreviewFresh: { color: COLORS.text, fontSize: 13, marginTop: 4, fontWeight: '600' },
  chatRowSide: { alignItems: 'flex-end', gap: 8, minWidth: 54 },
  chatRowTime: { color: COLORS.muted, fontSize: 11 },
  chatDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.accent, borderWidth: 1, borderColor: COLORS.accentText },
  chatBannerWrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  chatBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, margin: 12, padding: 14, borderRadius: 18, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.accentText },
  navBadge: { position: 'absolute', top: -2, left: '54%', minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: COLORS.error, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  navBadgeText: { color: COLORS.background, fontSize: 10, fontWeight: '800' },
  chatNote: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20, paddingBottom: 8 },
  chatNoteText: { color: COLORS.subtext, fontSize: 12 },
  sellerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, marginTop: 12, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, backgroundColor: COLORS.input },
  sellerName: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  nameSearch: { marginBottom: 16, justifyContent: 'center' },
  nameSearchClear: { position: 'absolute', right: 6, padding: 10 },
  nicknameStatus: { color: COLORS.subtext, fontSize: 12, marginTop: 8 },
  faqLink: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, marginBottom: 22, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16 },
  faqLinkText: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  faqItem: { marginBottom: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16 },
  faqQuestionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  faqQuestion: { flex: 1, color: COLORS.text, fontSize: 14, fontWeight: '800', lineHeight: 20 },
  faqAnswer: { color: COLORS.subtext, fontSize: 13, lineHeight: 21, paddingHorizontal: 16, paddingBottom: 16 },
  checkItemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 14 },
  checkEditButton: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: COLORS.line },
  checkDelete: { paddingVertical: 14, paddingHorizontal: 16 },
  checkDeleteText: { color: COLORS.error, fontSize: 13, fontWeight: '700' },
  checkItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14 },
  checkBox: { width: 24, height: 24, borderRadius: 7, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  checkBoxDone: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  checkMark: { color: COLORS.onAccent, fontWeight: '800' },
  checkText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  checkTextDone: { color: COLORS.subtext, textDecorationLine: 'line-through' },
  myContent: { paddingTop: 6, paddingHorizontal: 20, paddingBottom: 115 },
  mySection: { padding: 16, marginBottom: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  toggleLabel: { color: COLORS.text, fontSize: 13, fontWeight: '700', flex: 1, marginRight: 12 },
  toggle: { width: 46, height: 27, borderRadius: 999, backgroundColor: COLORS.muted, padding: 3 },
  toggleOn: { backgroundColor: COLORS.accent },
  toggleDot: { width: 21, height: 21, borderRadius: 11, backgroundColor: COLORS.onAccent },
  toggleDotOn: { marginLeft: 19 },
  inputRequired: { borderColor: COLORS.errorBorder, borderWidth: 2 },
  quickCardWide: { width: '100%', minHeight: 0 },
  chatSender: { color: COLORS.accentText, fontSize: 11, fontWeight: '800', marginBottom: 3 },
  chatLeave: { alignSelf: 'center', paddingHorizontal: 12, paddingBottom: 8 },
  chatSafetyAction: { alignSelf: 'flex-start', marginTop: 6, paddingVertical: 4, paddingRight: 10 },
  chatSafetyActionText: { color: COLORS.subtext, fontSize: 11, textDecorationLine: 'underline' },
  chatLeaveText: { color: COLORS.muted, fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
  stepHeader: { marginBottom: 8 },
  stepTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 24 },
  stepBack: { color: COLORS.accentText, fontSize: 15, fontWeight: '800' },
  stepCount: { color: COLORS.accentText, fontSize: 13, fontWeight: '800' },
  stepTrack: { height: 6, backgroundColor: COLORS.line, borderRadius: 999, overflow: 'hidden', marginTop: 8 },
  stepFill: { height: 6, backgroundColor: COLORS.accent, borderRadius: 999 },
  stepTitle: { color: COLORS.text, fontSize: 25, fontWeight: '800', marginTop: 18 },
  stepBody: { color: COLORS.subtext, fontSize: 14, lineHeight: 21, marginTop: 8 },
  skipButton: { alignItems: 'center', padding: 16, marginBottom: 12 },
  skipButtonText: { color: COLORS.accentText, fontSize: 15, fontWeight: '800', textDecorationLine: 'underline' },
  selectedFile: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginTop: 12 },
  formSubmit: { marginTop: 14, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.accent },
  formSubmitText: { color: COLORS.onAccent, fontSize: 15, fontWeight: '800' },
  inlineError: { color: COLORS.error, backgroundColor: COLORS.errorSurface, borderRadius: 12, padding: 11, fontSize: 13, lineHeight: 19, marginTop: 12 },
  filterRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  dateRow: { flexDirection: 'row', gap: 10 },
  marketPhotoRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  marketThumb: { width: 94, height: 100, borderRadius: 12, backgroundColor: COLORS.input },
  marketDetailImage: { width: '100%', height: 238, borderRadius: 15, backgroundColor: COLORS.input, marginBottom: 16 },
  marketPhotoPicker: { width: 145, height: 125, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 15, overflow: 'hidden' },
  marketPhotoPreview: { width: '100%', height: '100%' },
  marketPhotoPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  marketPhotoPlus: { color: COLORS.accentText, fontSize: 36, fontWeight: '600' },
  marketPhotoPickerText: { color: COLORS.subtext, fontSize: 12 },
  marketRemovePhoto: { marginTop: 7, fontSize: 12, color: COLORS.error },
  marketHandoffBlock: { marginTop: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18, padding: 16 },
  marketHoldRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  marketHoldCheck: { fontSize: 26, color: COLORS.accentText },
  marketHoldTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  marketHandoffMeta: { marginTop: 6, color: COLORS.accentText, fontSize: 11 },
  marketHandoffInfo: { marginTop: 16, borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, backgroundColor: COLORS.input, padding: 13 },
  marketHandoffLine: { marginTop: 6, color: COLORS.text, fontSize: 12, lineHeight: 18 },
  marketBlock: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16, padding: 16, marginBottom: 16 },
  marketBlockTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  moreTextOnBlock: { color: COLORS.accentText, fontSize: 12, fontWeight: '700' },
  marketBlockBody: { color: COLORS.subtext, fontSize: 14, lineHeight: 21, marginBottom: 8 },
  marketPreviewRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.line, marginTop: 4 },
  marketPreviewTitle: { color: COLORS.text, fontSize: 13, fontWeight: '700', flex: 1 },
  marketPreviewPrice: { color: COLORS.accentText, fontSize: 13, fontWeight: '800' },
  marketPreviewEmpty: { color: COLORS.subtext, fontSize: 12, marginTop: 8 },
  marketActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 16 },
  listingPrice: { color: COLORS.accentText, fontSize: 15, fontWeight: '800', marginTop: 6 },
  listingDetailTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800', lineHeight: 30, marginTop: 10 },
  listingDetailPrice: { color: COLORS.accentText, fontSize: 20, fontWeight: '800', marginTop: 8 },
  listingDescription: { color: COLORS.text, fontSize: 14, lineHeight: 22, marginTop: 16 },
  chatListing: { color: COLORS.subtext, fontSize: 12, fontWeight: '700', textAlign: 'center', paddingHorizontal: 20, marginBottom: 8 },
  chatContent: { paddingHorizontal: 20, paddingVertical: 10, gap: 8 },
  chatBubble: { alignSelf: 'flex-start', maxWidth: '80%', backgroundColor: COLORS.surface, borderRadius: 16, paddingHorizontal: 13, paddingVertical: 9 },
  chatBubbleMine: { alignSelf: 'flex-end', backgroundColor: COLORS.accent },
  chatText: { color: COLORS.text, fontSize: 14, lineHeight: 20 },
  chatTextMine: { color: COLORS.onAccent },
  chatInputRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 12 },
}));