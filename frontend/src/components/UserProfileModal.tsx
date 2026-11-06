import { useState, useEffect } from 'react';
import { Dialog } from 'primereact/dialog';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { getTotpCode } from '../services/totpService';
import { isPasskeySupported, listPasskeys, registerPasskey, deletePasskey, describePasskeyError, type PasskeyInfo } from '../services/passkeyService';
import { CARD_COLOR_PALETTE } from './AgendaAttendees';
import SafeQRCode from './SafeQRCode';
import { fetchGlobalAchievements, ACHIEVEMENT_CATEGORY_COLORS, achievementTitle, achievementDescription, type IGlobalAchievementsResult } from '../services/achievementService';
import AchievementIcon from './AchievementIcon';
import { PinnedAchievementBadge } from './PinnedAchievementBadge';
import { formatDate } from '../i18n/format';
import { useTranslation } from 'react-i18next';

interface Props {
  visible: boolean;
  onHide: () => void;
  currentUser: any;
  onUpdateUser?: (updatedUser: any) => void;
  onTogglePin?: (achId: string) => void;
}

export default function UserProfileModal({ visible, onHide, currentUser, onUpdateUser, onTogglePin }: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [cardColor, setCardColor] = useState('#0a4b7c');

  // Modals / Toggles
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [editCardColor, setEditCardColor] = useState('#0a4b7c');

  const [stats, setStats] = useState({ agendasCount: 0, totalItemsContributed: 0 });
  const [statsLoading, setStatsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [globalAchievements, setGlobalAchievements] = useState<IGlobalAchievementsResult | null>(null);
  const [achievementsLoading, setAchievementsLoading] = useState(false);

  // TOTP state
  // Passkeys of this person (loaded with the device's own code as proof)
  const passkeysAvailable = isPasskeySupported();
  const [passkeys, setPasskeys] = useState<PasskeyInfo[]>([]);
  const [passkeysLoading, setPasskeysLoading] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !currentUser || !passkeysAvailable) return;
    let cancelled = false;
    setPasskeysLoading(true);
    setPasskeyError(null);
    listPasskeys(currentUser)
      .then(list => { if (!cancelled) setPasskeys(list); })
      .catch(err => { if (!cancelled) setPasskeyError(describePasskeyError(err)); })
      .finally(() => { if (!cancelled) setPasskeysLoading(false); });
    return () => { cancelled = true; };
  }, [visible, currentUser, passkeysAvailable]);

  const handleRegisterPasskey = async () => {
    setPasskeyBusy(true);
    setPasskeyError(null);
    try {
      const created = await registerPasskey(currentUser);
      setPasskeys(prev => [...prev, created]);
      try { localStorage.setItem('flashagenda_passkey_hint_dismissed', 'true'); } catch { /* ignore */ }
    } catch (err) {
      setPasskeyError(describePasskeyError(err));
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleDeletePasskey = async (id: string) => {
    setPasskeyBusy(true);
    setPasskeyError(null);
    try {
      await deletePasskey(currentUser, id);
      setPasskeys(prev => prev.filter(p => p.id !== id));
    } catch (err) {
      setPasskeyError(describePasskeyError(err));
    } finally {
      setPasskeyBusy(false);
    }
  };

  const [totp, setTotp] = useState(() => {
    if (currentUser?.secretGuid) {
      return getTotpCode(currentUser.secretGuid, 300);
    }
    return { code: currentUser?.securityCode || '----', remainingSeconds: 300 };
  });

  useEffect(() => {
    if (!currentUser || !visible) return;
    const loadAchievements = async () => {
      setAchievementsLoading(true);
      try {
        const userId = currentUser.id || currentUser._id || '';
        const userName = currentUser.name || '';
        const res = await fetchGlobalAchievements(userId, userName, {
          cardColor: currentUser.cardColor,
          avatarUrl: currentUser.avatarUrl,
          securityCode: currentUser.securityCode,
          secretGuid: currentUser.secretGuid
        });
        if (res) {
          setGlobalAchievements(res);
        }
      } catch (err) {
        console.error('Failed to load achievements in profile:', err);
      } finally {
        setAchievementsLoading(false);
      }
    };
    loadAchievements();
  }, [currentUser, visible]);

  const handleTogglePin = async (achId: string) => {
    if (!currentUser) return;
    const currentPins: string[] = currentUser.pinnedAchievements || [];
    let updatedPins: string[];
    if (currentPins.includes(achId)) {
      updatedPins = currentPins.filter(id => id !== achId);
    } else {
      if (currentPins.length >= 3) {
        updatedPins = [...currentPins.slice(1), achId];
      } else {
        updatedPins = [...currentPins, achId];
      }
    }

    const updatedUser = { ...currentUser, pinnedAchievements: updatedPins };
    if (onUpdateUser) {
      onUpdateUser(updatedUser);
    }
    if (onTogglePin) {
      onTogglePin(achId);
    }

    try {
      await fetch('/api/agendas/user-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id || currentUser._id,
          oldName: currentUser.name,
          name: currentUser.name,
          pinnedAchievements: updatedPins
        })
      });
    } catch (err) {
      console.error('Failed to sync pinned achievements:', err);
    }
  };

  useEffect(() => {
    if (!currentUser?.secretGuid || !visible) return;
    const interval = setInterval(() => {
      setTotp(getTotpCode(currentUser.secretGuid, 300));
    }, 1000);
    return () => clearInterval(interval);
  }, [currentUser?.secretGuid, visible]);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || '');
      setEmail(currentUser.email || '');
      setAvatarUrl(currentUser.avatarUrl || '');
      setCardColor(currentUser.cardColor || '#0a4b7c');
    }
  }, [currentUser, visible]);

  useEffect(() => {
    if (!currentUser || !visible) return;
    const fetchUserStats = async () => {
      setStatsLoading(true);
      try {
        const userId = currentUser.id || currentUser._id || '';
        const userName = currentUser.name || '';
        const response = await fetch(`/api/agendas/user-stats?user=${encodeURIComponent(userId)}&name=${encodeURIComponent(userName)}`);
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (err) {
        console.error('Failed to fetch user stats:', err);
      } finally {
        setStatsLoading(false);
      }
    };
    fetchUserStats();
  }, [currentUser, visible]);

  if (!currentUser) return null;

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  const handleOpenEdit = () => {
    setEditName(name);
    setEditEmail(email);
    setEditAvatar(avatarUrl);
    setEditCardColor(cardColor || '#0a4b7c');
    setEditModalVisible(true);
  };

  const handleSaveUser = async () => {
    if (!editName.trim()) return;
    setSaving(true);

    const updatedUser = {
      ...currentUser,
      name: editName.trim(),
      email: editEmail.trim() || undefined,
      avatarUrl: editAvatar.trim() || undefined,
      cardColor: editCardColor
    };

    setName(updatedUser.name);
    setEmail(updatedUser.email || '');
    setAvatarUrl(updatedUser.avatarUrl || '');
    setCardColor(updatedUser.cardColor);

    try {
      await fetch('/api/agendas/user-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id || currentUser._id,
          oldName: currentUser.name,
          name: updatedUser.name,
          email: updatedUser.email,
          avatarUrl: updatedUser.avatarUrl,
          cardColor: updatedUser.cardColor
        })
      });
    } catch (err) {
      console.error('Failed to update profile server side:', err);
    }

    localStorage.setItem('flashagenda_last_user', JSON.stringify(updatedUser));
    if (onUpdateUser) {
      onUpdateUser(updatedUser);
    }

    setEditModalVisible(false);
    setSaving(false);
  };

  const safeName = (name || currentUser.name || '').slice(0, 40);
  const safeEmail = (email || currentUser.email || '').slice(0, 60);

  const qrData = JSON.stringify({
    id: currentUser.id || currentUser._id,
    name: safeName,
    email: safeEmail,
    cardColor: cardColor || currentUser.cardColor,
    securityCode: currentUser.securityCode,
    secretGuid: currentUser.secretGuid
  });

  const transferUrl = `${window.location.origin}?userTransfer=${encodeURIComponent(qrData)}`;

  return (
    <>
      <Dialog
        visible={visible}
        onHide={onHide}
        showHeader={false}
        style={{ width: '95vw', maxWidth: '1150px', border: 'none', background: 'transparent', boxShadow: 'none' }}
        contentStyle={{ padding: 0, background: 'transparent', border: 'none', boxShadow: 'none', overflowY: 'auto', maxHeight: '90vh' }}
        maskStyle={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(6px)' }}
        modal
        dismissableMask
      >
        <div className="relative flex flex-column align-items-center">

          {/* Exact Agenda Person Card - Credit Card Aspect Ratio (1.586:1) */}
          <div
            className="relative overflow-hidden w-full select-none flex flex-column justify-content-between transition-all"
            style={{
              maxWidth: '480px',
              aspectRatio: '85.6 / 54',
              height: 'auto',
              background: `linear-gradient(135deg, rgba(255, 255, 255, 0.15) 0%, rgba(0, 0, 0, 0.25) 100%), ${cardColor || '#0a4b7c'}`,
              fontFamily: 'system-ui, -apple-system, sans-serif',
              border: '4px solid #000',
              boxShadow: '8px 8px 0px #000',
              borderRadius: '16px'
            }}
          >
            {/* Corner Banderole */}
            <div className="corner-banderole" style={{ fontSize: '0.75rem', padding: '0.35rem 2rem' }}>
              {showQr ? t('profile.card.transferBanner') : t('profile.card.thatsYou')}
            </div>

            {showQr ? (
              /* Card QR Code Mode */
              <div className="flex flex-column align-items-center justify-content-center h-full p-3 sm:p-4 text-center text-white gap-2">
                <div className="bg-white p-2 border-round-xl border-2 border-black shadow-4">
                  <SafeQRCode value={transferUrl} size={150} level="L" />
                </div>
                <span className="text-3xs sm:text-xs opacity-90 max-w-20rem">
                  {t('profile.card.scanHint')}
                </span>
                <Button
                  label={t('profile.card.backToCard')}
                  icon="pi pi-arrow-left"
                  onClick={() => setShowQr(false)}
                  className="p-button-warning p-button-sm font-bold text-xs p-button-outlined border-1 py-1 px-3 mt-1"
                />
              </div>
            ) : (
              /* Card Standard Mode */
              <div className="flex h-full text-white p-4 sm:p-5 align-items-center">

                {/* Left: Profile Avatar */}
                <div className="relative flex align-items-center justify-content-center border-right-1 border-white-alpha-30 pr-3 sm:pr-4 mr-3 sm:mr-4 flex-shrink-0">
                  <div className="relative flex align-items-center justify-content-center">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={name}
                        style={{ width: '5.2rem', height: '5.2rem', objectFit: 'cover' }}
                        className="border-circle border-2 border-white-alpha-40 shadow-3"
                      />
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" style={{ width: '5.2rem', height: '5.2rem' }} className="text-white-alpha-90">
                        <path d="M12,19.2C9.5,19.2 7.29,17.92 6,16C6.03,14 10,12.9 12,12.9C14,12.9 17.97,14 18,16C16.71,17.92 14.5,19.2 12,19.2M12,5A3,3 0 0,1 15,8A3,3 0 0,1 12,11A3,3 0 0,1 9,8A3,3 0 0,1 12,5M12,2A10,10 0 0,0 2,12A10,10 0 0,0 22,12C22,6.47 17.5,2 12,2Z" />
                      </svg>
                    )}

                    {/* Camera edit button */}
                    <button
                      onClick={handleOpenEdit}
                      className="absolute bottom-0 right-0 bg-yellow-500 text-black border-circle border-1 border-black p-1 flex align-items-center justify-content-center cursor-pointer hover:scale-110 transition-transform shadow-2"
                      style={{ width: '2rem', height: '2rem', margin: '0 0.25rem -0.25rem 0' }}
                      title={t('profile.card.changeAvatar')}
                    >
                      <i className="pi pi-camera text-xs font-bold" />
                    </button>
                  </div>
                </div>

                {/* Right: Details */}
                <div className="flex flex-column flex-1 justify-content-center m-0 p-0 min-w-0">
                  <div className="flex justify-content-between align-items-start mb-2 gap-2">
                    <div className="font-bold text-xl sm:text-2xl overflow-hidden text-overflow-ellipsis white-space-nowrap text-white flex-1 min-w-0">
                      {name || t('profile.card.unknown')}
                    </div>

                    {/* Action Buttons: QR Code & Pencil */}
                    <div className="flex align-items-center gap-2 flex-shrink-0 mr-4">
                      <button
                        onClick={() => setShowQr(!showQr)}
                        className={`bg-black-alpha-40 hover:bg-yellow-500 hover:text-black ${showQr ? 'bg-yellow-500 text-black' : 'text-white-alpha-80'} border-circle border-1 border-white-alpha-30 p-1 flex align-items-center justify-content-center cursor-pointer transition-colors`}
                        style={{ width: '2rem', height: '2rem' }}
                        title={t('profile.card.transferQr')}
                      >
                        <i className="pi pi-qrcode text-sm font-bold" />
                      </button>

                      <button
                        onClick={handleOpenEdit}
                        className="bg-black-alpha-40 hover:bg-yellow-500 hover:text-black text-white-alpha-80 border-circle border-1 border-white-alpha-30 p-1 flex align-items-center justify-content-center cursor-pointer transition-colors"
                        style={{ width: '2rem', height: '2rem' }}
                        title={t('profile.card.edit')}
                      >
                        <i className="pi pi-pencil text-sm font-bold" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-column gap-2 text-sm text-white-alpha-90">
                    <div>
                      <strong className="block text-2xs text-white-alpha-60 uppercase tracking-wide">{t('profile.card.email')}</strong>
                      {email ? (
                        <a
                          href={`mailto:${email}`}
                          className="m-0 p-0 line-height-1 text-white-alpha-90 hover:text-yellow-300 flex align-items-center gap-1 font-semibold overflow-hidden text-overflow-ellipsis"
                          title={email}
                        >
                          <i className="mdi mdi-email text-yellow-400 text-xs flex-shrink-0" />
                          <span className="overflow-hidden text-overflow-ellipsis white-space-nowrap">{email}</span>
                        </a>
                      ) : (
                        <span
                          onClick={handleOpenEdit}
                          className="m-0 p-0 line-height-1 text-white-alpha-50 hover:text-yellow-300 flex align-items-center gap-1 cursor-pointer italic"
                        >
                          <i className="mdi mdi-email-plus-outline text-xs flex-shrink-0" />
                          <span>{t('profile.card.addEmail')}</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-nogutter border-top-1 border-white-alpha-20 pt-2 mt-1">
                      <div className="col-6">
                        <strong className="block text-2xs text-white-alpha-60 uppercase tracking-wide">{t('profile.card.agendas')}</strong>
                        <span className="m-0 p-0 line-height-1 font-bold text-base text-yellow-300">
                          {statsLoading ? '...' : t('profile.card.agendasJoined', { n: stats.agendasCount })}
                        </span>
                      </div>
                      <div className="col-6">
                        <strong className="block text-2xs text-white-alpha-60 uppercase tracking-wide">{t('profile.card.items')}</strong>
                        <span className="m-0 p-0 line-height-1 font-bold text-base text-yellow-300">
                          {statsLoading ? '...' : t('profile.card.itemsCreated', { n: stats.totalItemsContributed })}
                        </span>
                      </div>
                    </div>

                    {/* Pinned Badges on large card */}
                    {((currentUser?.pinnedAchievements || []).length > 0) && (
                      <div
                        className="flex align-items-center mt-2 pt-1 border-top-1 border-white-alpha-20"
                        style={{ gap: '0.75rem' }}
                      >
                        {(currentUser.pinnedAchievements || []).slice(0, 3).map((achId: string) => (
                          <PinnedAchievementBadge key={achId} achId={achId} size="normal" />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* TOTP Code Badge at Bottom Left */}
                  <div
                    className="absolute bottom-0 left-0 m-1 px-2 py-1 text-xs font-mono opacity-90 hover:opacity-100 text-white flex align-items-center gap-2 cursor-text select-text z-2"
                    style={{ userSelect: 'text', WebkitUserSelect: 'text' }}
                    onClick={(e) => e.stopPropagation()}
                    title={t('profile.card.totpTitle')}
                  >
                    <span className="select-text" style={{ userSelect: 'text', WebkitUserSelect: 'text' }}>
                      {t('profile.card.code', { code: currentUser.secretGuid ? totp.code : (currentUser.securityCode || '----') })}
                    </span>
                    {currentUser.secretGuid && (
                      <span className="text-yellow-400 font-bold ml-1 opacity-90" style={{ fontSize: '0.8rem' }}>
                        ⏱️ {formatTimer(totp.remainingSeconds)}
                      </span>
                    )}
                  </div>

                </div>
              </div>
            )}
          </div>

          {/* Passkeys: sign in with fingerprint or face instead of the code */}
          {passkeysAvailable && currentUser && (
            <div className="w-full mt-3 p-2 sm:p-3 text-white relative" style={{ maxWidth: '1150px' }} data-testid="passkey-section">
              <div className="flex align-items-center justify-content-between pb-2 mb-2 border-bottom-1 border-white-alpha-20 gap-2">
                <div className="flex align-items-center gap-2">
                  <i className="pi pi-shield text-xl text-yellow-400"></i>
                  <h3 className="text-lg sm:text-xl font-bold text-yellow-500 m-0 uppercase tracking-wide" style={{ textShadow: '2px 2px 0px #000' }}>
                    {t('profile.passkeys.heading')}
                  </h3>
                </div>
                <Button
                  label={t('profile.passkeys.register')}
                  icon="pi pi-plus"
                  data-testid="passkey-register"
                  loading={passkeyBusy}
                  onClick={handleRegisterPasskey}
                  className="comic-button p-button-sm font-bold bg-yellow-400 text-black border-black border-2"
                />
              </div>
              <p className="m-0 mb-2 text-xs text-gray-300">
                {t('profile.passkeys.intro')}
              </p>
              {passkeyError && (
                <p className="m-0 mb-2 text-xs text-red-300 font-bold flex align-items-center gap-1" data-testid="passkey-error">
                  <i className="pi pi-exclamation-circle" />
                  <span>{passkeyError}</span>
                </p>
              )}
              {passkeysLoading ? (
                <div className="text-xs text-yellow-400 font-bold"><i className="pi pi-spin pi-spinner mr-2" />{t('profile.passkeys.loading')}</div>
              ) : passkeys.length === 0 ? (
                <div className="text-xs text-gray-400 font-bold" data-testid="passkey-empty">{t('profile.passkeys.empty')}</div>
              ) : (
                <ul className="list-none m-0 p-0 flex flex-column gap-2" data-testid="passkey-list">
                  {passkeys.map(pk => (
                    <li key={pk.id} className="flex align-items-center justify-content-between gap-2 bg-black-alpha-30 border-round p-2" data-testid="passkey-item">
                      <div className="flex flex-column min-w-0">
                        <span className="font-bold text-sm overflow-hidden text-overflow-ellipsis white-space-nowrap">{pk.label}</span>
                        <span className="text-xs text-gray-400">
                          {t('profile.passkeys.createdOn', { date: pk.createdAt ? formatDate(pk.createdAt) : '–' })}
                          {pk.backedUp ? t('profile.passkeys.synced') : ''}
                        </span>
                      </div>
                      <Button
                        icon="pi pi-trash"
                        data-testid="passkey-delete"
                        title={t('profile.passkeys.delete')}
                        disabled={passkeyBusy}
                        onClick={() => handleDeletePasskey(pk.id)}
                        className="p-button-rounded p-button-text p-button-danger p-button-sm"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Global Achievements Section (Gamification Showcase) */}
          <div
            className="w-full mt-3 p-2 sm:p-3 text-white relative select-none"
            style={{ maxWidth: '1150px' }}
          >
            <div className="flex align-items-center justify-content-between pb-2 mb-2 border-bottom-1 border-white-alpha-20">
              <div className="flex align-items-center gap-2">
                <i className="mdi mdi-trophy text-xl text-yellow-400"></i>
                <div>
                  <h3
                    className="text-lg sm:text-xl font-bold text-yellow-500 m-0 uppercase tracking-wide"
                    style={{ textShadow: '2px 2px 0px #000' }}
                  >
                    {t('profile.trophies.heading')}
                  </h3>
                </div>
              </div>

              {globalAchievements && (
                <div className="text-right">
                  <span className="bg-yellow-400 text-black text-2xs font-bold px-2 py-1 border-round uppercase flex align-items-center gap-1">
                    <i className="mdi mdi-pin"></i> {t('profile.trophies.pinned', { n: (currentUser?.pinnedAchievements || []).length })}
                  </span>
                </div>
              )}
            </div>

            {achievementsLoading ? (
              <div className="text-center p-3 text-xs text-yellow-400 font-bold">
                <i className="pi pi-spin pi-spinner mr-2" />
                {t('profile.trophies.loading')}
              </div>
            ) : globalAchievements ? (
              <div className="pt-2">
                <div
                  className="w-full max-h-24rem overflow-y-auto pr-1"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
                    gap: '0.75rem'
                  }}
                >
                  {globalAchievements.achievements.map(ach => {
                    const isPinned = (currentUser?.pinnedAchievements || []).includes(ach.id);
                    const catColor = ACHIEVEMENT_CATEGORY_COLORS[ach.category] || '#374151';

                    return (
                      <div
                        key={ach.id}
                        className={`p-3 sm:p-4 flex align-items-center gap-3 transition-transform hover:scale-101 select-none relative overflow-hidden ${!ach.unlocked ? 'opacity-70' : ''
                          }`}
                        style={{
                          background: ach.unlocked
                            ? isPinned
                              ? `linear-gradient(135deg, rgba(250, 204, 21, 0.35) 0%, rgba(0, 0, 0, 0.45) 100%), ${catColor}`
                              : `linear-gradient(135deg, rgba(255, 255, 255, 0.15) 0%, rgba(0, 0, 0, 0.4) 100%), ${catColor}`
                            : 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                          border: isPinned
                            ? '3px solid #facc15'
                            : (ach.unlocked ? '3px solid #000' : '2px solid #374151'),
                          boxShadow: isPinned
                            ? '4px 4px 0px #000, 0 0 14px rgba(250, 204, 21, 0.45)'
                            : '4px 4px 0px #000',
                          borderRadius: '12px',
                          minHeight: '105px'
                        }}
                      >
                        {ach.unlocked && (
                          <div className="corner-banderole-unlocked">
                            <i className="pi pi-check text-xs font-bold" /> {t('profile.trophies.unlocked')}
                          </div>
                        )}

                        <div
                          className={`border-circle border-2 border-black flex align-items-center justify-content-center text-xl flex-shrink-0 shadow-2 ${ach.unlocked ? 'bg-yellow-400 text-black' : 'bg-gray-800 text-gray-400'
                            }`}
                          style={{ width: '2.8rem', height: '2.8rem' }}
                        >
                          <AchievementIcon icon={ach.icon} isLocked={!ach.unlocked} className="text-xl" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex align-items-center justify-content-between gap-1">
                            <span
                              className="font-bold text-sm sm:text-base text-white overflow-hidden text-overflow-ellipsis white-space-nowrap"
                              style={{ textShadow: '1px 1px 0px #000' }}
                            >
                              {achievementTitle(ach)}
                            </span>
                            {ach.unlocked && (
                              <button
                                onClick={() => handleTogglePin(ach.id)}
                                className={`border-none border-circle p-1 cursor-pointer flex align-items-center justify-content-center transition-colors shadow-2 ${isPinned
                                    ? 'bg-yellow-400 text-black'
                                    : 'bg-black-alpha-40 text-gray-200 hover:bg-yellow-500 hover:text-black'
                                  }`}
                                style={{ width: '1.8rem', height: '1.8rem' }}
                                title={isPinned ? t('profile.trophies.unpin') : t('profile.trophies.pin')}
                              >
                                <i className={isPinned ? "mdi mdi-pin text-xs font-bold" : "mdi mdi-pin-outline text-xs font-bold"} />
                              </button>
                            )}
                          </div>
                          <div
                            className="text-2xs text-white-alpha-90 line-height-2 mt-1 overflow-hidden text-overflow-ellipsis"
                            style={{ textShadow: '1px 1px 0px rgba(0,0,0,0.5)' }}
                          >
                            {achievementDescription(ach)}
                          </div>
                          {!ach.unlocked && (
                            <div className="flex align-items-center justify-content-end mt-2 text-2xs font-bold text-gray-400">
                              <span>
                                {ach.current} / {ach.target}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center p-3 text-xs text-gray-400">
                {t('profile.trophies.noData')}
              </div>
            )}
          </div>

          {/* Bottom Dialog Close Button */}
          <div className="flex justify-content-center mt-4">
            <Button
              label={t('profile.close')}
              icon="pi pi-times font-bold"
              onClick={onHide}
              className="p-button-warning comic-button font-bold text-sm px-4 py-2"
            />
          </div>
        </div>
      </Dialog>

      {/* Edit Modal */}
      <Dialog
        header={t('profile.edit.title')}
        visible={editModalVisible}
        onHide={() => setEditModalVisible(false)}
        style={{ width: '90vw', maxWidth: '420px' }}
        modal
        dismissableMask
        className="p-fluid glass-panel"
      >
        <div className="flex flex-column gap-3 pt-2">
          <div className="flex flex-column gap-1">
            <label className="text-xs font-bold text-gray-300">{t('profile.edit.name')}</label>
            <InputText
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={t('profile.edit.namePlaceholder')}
              className="p-inputtext-sm"
            />
          </div>

          <div className="flex flex-column gap-1">
            <label className="text-xs font-bold text-gray-300">{t('profile.edit.email')}</label>
            <InputText
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder={t('profile.edit.emailPlaceholder')}
              className="p-inputtext-sm"
            />
          </div>

          <div className="flex flex-column gap-1">
            <label className="text-xs font-bold text-gray-300">{t('profile.edit.avatar')}</label>
            <InputText
              value={editAvatar}
              onChange={(e) => setEditAvatar(e.target.value)}
              placeholder={t('profile.edit.avatarPlaceholder')}
              className="p-inputtext-sm"
            />
          </div>

          {/* Color Palette Swatches */}
          <div className="flex flex-column gap-1 mt-1">
            <label className="text-xs font-bold text-gray-300">{t('profile.edit.cardColor')}</label>
            <div className="flex flex-wrap gap-2 py-1">
              {CARD_COLOR_PALETTE.map((c, i) => (
                <div
                  key={i}
                  onClick={() => setEditCardColor(c)}
                  className={`cursor-pointer border-circle border-2 transition-transform hover:scale-110 shadow-2 ${editCardColor === c ? 'border-yellow-400 scale-125' : 'border-black opacity-80'}`}
                  style={{ width: '1.8rem', height: '1.8rem', background: c }}
                  title={t('profile.edit.cardColor')}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-content-end gap-2 mt-3">
            <Button
              label={t('profile.edit.cancel')}
              icon="pi pi-times"
              className="p-button-text p-button-secondary text-sm"
              onClick={() => setEditModalVisible(false)}
            />
            <Button
              label={t('profile.edit.save')}
              icon="pi pi-check"
              loading={saving}
              onClick={handleSaveUser}
              className="p-button-warning comic-button font-bold text-sm"
            />
          </div>
        </div>
      </Dialog>
    </>
  );
}
