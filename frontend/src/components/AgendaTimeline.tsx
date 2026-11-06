import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import { Timeline } from 'primereact/timeline';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import {
  MDXEditor,
  type MDXEditorMethods,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  markdownShortcutPlugin,
  linkPlugin,
  linkDialogPlugin,
  imagePlugin,
  toolbarPlugin,
  UndoRedo,
  BoldItalicUnderlineToggles,
  ListsToggle,
  BlockTypeSelect,
  CreateLink,
  InsertImage
} from '@mdxeditor/editor';
import '@mdxeditor/editor/style.css';
import { READONLY_PLUGINS } from '../utils/markdownPlugins';
import SectionCollapseToggle from './SectionCollapseToggle';
import { useCollapsedSection } from '../hooks/useCollapsedSection';

const EDITOR_PLUGINS = [
  headingsPlugin(),
  listsPlugin(),
  quotePlugin(),
  thematicBreakPlugin(),
  markdownShortcutPlugin(),
  linkPlugin(),
  linkDialogPlugin(),
  imagePlugin(),
  toolbarPlugin({
    toolbarContents: () => (
      <>
        <UndoRedo />
        <BoldItalicUnderlineToggles />
        <BlockTypeSelect />
        <ListsToggle />
        <CreateLink />
        <InsertImage />
      </>
    )
  })
];


import { Checkbox } from 'primereact/checkbox';
import { PollVoteModal, type IPoll } from './PollVoteModal';
import { TransferItemModal } from './TransferItemModal';
import { PersonChip, getAttendeeColor } from './PersonChip';
import { formatTimer } from '../utils/attendeeUtils';
import { isAgendaClosedForItems } from '../utils/agendaOverview';
import { editorTranslation } from '../utils/editorTranslation';
import { useTranslation } from 'react-i18next';
import { intlLocale } from '../i18n/format';
import { SESSION_NOTE_STORED_PREFIX } from '../utils/sessionNote';

export interface IAttachment {
  name: string;
  url: string;
  type: 'image' | 'pdf' | string;
  size?: number;
}

export interface IEmojiReaction {
  emoji: string;
  users: string[];
}

export interface IComment {
  id: string;
  author: string;
  createdBy?: string;
  text: string;
  attachments?: IAttachment[];
  reactions?: IEmojiReaction[];
  createdAt: string | Date;
}

export interface IItemTransfer {
  toUserId?: string;
  toUserName: string;
  fromUserId?: string;
  fromUserName?: string;
  status: 'pending' | 'accepted' | 'rejected';
  transferredAt?: string | Date;
}

export interface AgendaItem {
  _id?: string;
  id?: string;
  title: string;
  description?: string;
  author?: string;
  createdBy?: string;
  transferredTo?: IItemTransfer;
  imageUrl?: string;
  imageUrls?: string[];
  completed?: boolean;
  upvotes?: string[];
  pinned?: boolean;
  poll?: IPoll;
  comments?: IComment[];
  notes?: string;
  durationSeconds?: number;
  systemKey?: 'welcome' | 'next_meeting' | 'location';
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

interface Props {
  agenda?: any;
  items: AgendaItem[];
  attendees?: any[];
  currentUser: any;
  isCreator?: boolean;
  onUpdate: (items: AgendaItem[]) => void | Promise<void>;
  onUpdateAgenda?: (updates: any) => void | Promise<void>;
  onStartLiveMeeting?: () => void;
}

// ─── Helper for sorting while retaining pinned and system standard items' positions ───
const sortWithPinned = (
  items: AgendaItem[],
  compareFn: (a: AgendaItem, b: AgendaItem) => number
): AgendaItem[] => {
  const unpinnedItems: AgendaItem[] = [];
  const result: (AgendaItem | null)[] = new Array(items.length).fill(null);

  items.forEach((item, index) => {
    if (item.pinned || item.systemKey) {
      result[index] = item;
    } else {
      unpinnedItems.push(item);
    }
  });

  unpinnedItems.sort(compareFn);

  let unpinnedIdx = 0;
  for (let i = 0; i < result.length; i++) {
    if (result[i] === null) {
      result[i] = unpinnedItems[unpinnedIdx++];
    }
  }

  return result as AgendaItem[];
};

// ─── Memoized AgendaCard ───────────────────────────────────────────────────
interface AgendaCardProps {
  item: AgendaItem;
  index: number;
  currentUserId: string | undefined;
  currentUser: any;
  attendees: any[];
  isCreator: boolean;
  onToggleCompleted: (index: number) => void;
  onToggleUpvote: (index: number) => void;
  onTogglePinned: (index: number) => void;
  onDelete: (index: number) => void;
  onEdit: (index: number) => void;
  onPreviewImage: (url: string) => void;
  onOpenVoteModal: (index: number) => void;
  onOpenTransferModal?: (index: number) => void;
  onCancelTransfer?: (index: number) => void;
  onAddComment: (index: number, text: string, attachments: IAttachment[]) => Promise<void>;
  onDeleteComment: (index: number, commentId: string) => Promise<void>;
  onToggleCommentReaction: (index: number, commentId: string, emoji: string) => Promise<void>;
}

const AgendaCard = memo(function AgendaCard({
  item,
  index,
  currentUserId,
  currentUser,
  attendees,
  isCreator,
  onToggleCompleted,
  onToggleUpvote,
  onTogglePinned,
  onDelete,
  onEdit,
  onPreviewImage,
  onOpenVoteModal,
  onOpenTransferModal,
  onCancelTransfer,
  onAddComment,
  onDeleteComment,
  onToggleCommentReaction,
}: AgendaCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentAttachments, setCommentAttachments] = useState<IAttachment[]>([]);
  const [commentError, setCommentError] = useState('');
  const commentInputRef = useRef<HTMLDivElement>(null);
  const { t, i18n } = useTranslation();

  const commentsList = item.comments || [];
  const commentsCount = commentsList.length;

  const hasDetails = !!(
    item.description ||
    item.imageUrl ||
    (item.imageUrls && item.imageUrls.length > 0) ||
    (item.upvotes && item.upvotes.length > 0) ||
    commentsCount > 0 ||
    showCommentForm
  );

  const isCompleted = !!item.completed;
  const isPinned = !!item.pinned;
  const hasUpvoted = useMemo(
    () => !!(currentUserId && (item.upvotes || []).includes(currentUserId)),
    [currentUserId, item.upvotes]
  );
  const upvoteCount = item.upvotes?.length || 0;

  const isItemCreator = useMemo(() => {
    if (!currentUserId) return false;
    // If transferred and accepted: EXCLUSIVELY the recipient is the active owner
    if (item.transferredTo && item.transferredTo.status === 'accepted') {
      const recId = item.transferredTo.toUserId;
      const recName = item.transferredTo.toUserName?.trim().toLowerCase();
      if (recId && recId === currentUserId) return true;
      if (currentUser?.name && recName === currentUser.name.trim().toLowerCase()) return true;
      return false; // The person who transferred it has given away the rights
    }
    if (isCreator) return true;
    // Otherwise original creator
    if (!item.createdBy) return true;
    return (
      item.createdBy === currentUserId ||
      (currentUser?.name && item.author?.trim().toLowerCase() === currentUser.name.trim().toLowerCase()) ||
      (currentUser?.name && item.createdBy?.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
    );
  }, [currentUserId, currentUser, isCreator, item.createdBy, item.author, item.transferredTo]);

  const authorName = useMemo(() => {
    if (item.createdBy) {
      const attendee = attendees.find(
        (a: any) =>
          (a.id && a.id === item.createdBy) ||
          (a._id && a._id === item.createdBy) ||
          (a.name && a.name.trim().toLowerCase() === item.createdBy?.trim().toLowerCase())
      );
      if (attendee) return attendee.name;
    }
    if (item.author && item.author !== 'Unbekannt') return item.author;
    return item.createdBy || item.author || t('timeline.card.unknownAuthor');
  }, [item.createdBy, item.author, attendees, t]);

  const authorAttendeeData = useMemo(() => {
    const { attendee, color } = getAttendeeColor(attendees, item.createdBy || authorName);
    return { attendee, chipColor: color };
  }, [item.createdBy, authorName, attendees]);

  const recipientAttendeeData = useMemo(() => {
    if (!item.transferredTo) return null;
    const recipientName = item.transferredTo.toUserName;
    const recipientId = item.transferredTo.toUserId;
    const { attendee, color } = getAttendeeColor(attendees, recipientId || recipientName);
    return { name: recipientName, attendee, chipColor: color, status: item.transferredTo.status };
  }, [item.transferredTo, attendees]);

  const getCommentAuthorData = useCallback(
    (comment: IComment) => {
      const { attendee, color } = getAttendeeColor(attendees, comment.createdBy || comment.author);
      return { attendee, chipColor: color };
    },
    [attendees]
  );

  const handleCommentFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCommentError('');
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      if (file.size > 10 * 1024 * 1024) {
        setCommentError(t('timeline.comments.errorTooLarge'));
        return;
      }
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        setCommentError(t('timeline.comments.errorPdfOnly'));
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        const rawData = evt.target?.result as string;
        if (!rawData) return;
        setCommentAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            url: rawData,
            type: 'pdf',
            size: file.size,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const submitComment = async () => {
    if (!commentText.trim() && commentAttachments.length === 0) return;
    await onAddComment(index, commentText.trim(), commentAttachments);
    setCommentText('');
    setCommentAttachments([]);
    setCommentError('');
    setShowCommentForm(false);
  };

  const createdAtLabel = useMemo(
    () =>
      item.createdAt
        ? new Date(item.createdAt).toLocaleString(intlLocale(), {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : null,
    [item.createdAt, i18n.language]
  );

  const updatedAtLabel = useMemo(
    () =>
      item.updatedAt
        ? new Date(item.updatedAt).toLocaleString(intlLocale(), {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : null,
    [item.updatedAt, i18n.language]
  );

  return (
    <div
      data-testid={`agenda-item-${index}`}
      className={`mb-4 comic-panel-dark p-3 sm:p-4 transition-opacity ${isCompleted ? 'opacity-80' : ''} ${isPinned ? 'border-left-3 border-yellow-400' : ''}`}
    >
      <div className="flex flex-column sm:flex-row justify-content-between align-items-start sm:align-items-center mb-2 gap-2">
        <div className="flex-1 min-w-0 w-full sm:w-auto">
          <div className="flex flex-wrap gap-2 text-xs text-gray-500 mb-2 align-items-center">
            {createdAtLabel && (
              <span className="flex align-items-center gap-1" title={t('timeline.card.createdAt')}>
                <i className="pi pi-calendar-plus" style={{ fontSize: '0.7rem' }}></i>
                {createdAtLabel}
              </span>
            )}
            {updatedAtLabel && (
              <span className="flex align-items-center gap-1" title={t('timeline.card.updatedAt')}>
                <i className="pi pi-pencil" style={{ fontSize: '0.7rem' }}></i>
                {updatedAtLabel}
              </span>
            )}
            {item.durationSeconds && item.durationSeconds > 0 ? (
              <span
                data-testid={`item-duration-badge-${index}`}
                className="flex align-items-center gap-1 text-yellow-400 font-semibold"
                title={t('timeline.card.duration')}
              >
                <i className="pi pi-clock" style={{ fontSize: '0.7rem' }} />
                <span>{formatTimer(item.durationSeconds)}</span>
              </span>
            ) : null}
            {/* Author Chip & Optional Transferred Chip */}
            <div className="inline-flex align-items-center flex-wrap gap-1">
              <PersonChip
                name={authorName}
                avatarUrl={authorAttendeeData.attendee?.avatarUrl}
                color={authorAttendeeData.chipColor}
                title={t('timeline.card.createdBy', { name: authorName })}
                size="sm"
              />

              {recipientAttendeeData && (
                <>
                  <i className="pi pi-arrow-right text-yellow-400 font-bold text-xs mx-1" title={t('timeline.card.transferredToIcon')} />
                  <PersonChip
                    name={recipientAttendeeData.name}
                    avatarUrl={recipientAttendeeData.attendee?.avatarUrl}
                    color={recipientAttendeeData.chipColor}
                    status={recipientAttendeeData.status}
                    title={
                      recipientAttendeeData.status === 'pending'
                        ? t('timeline.card.transferPending', { name: recipientAttendeeData.name })
                        : recipientAttendeeData.status === 'rejected'
                        ? t('timeline.card.transferRejected', { name: recipientAttendeeData.name })
                        : t('timeline.card.transferredTo', { name: recipientAttendeeData.name })
                    }
                    size="sm"
                  />
                  {recipientAttendeeData.status === 'pending' && isItemCreator && onCancelTransfer && (
                    <Button
                      icon="pi pi-times"
                      rounded
                      text
                      className="p-button-xs text-yellow-400 hover:text-red-400 p-0 ml-1"
                      title={t('timeline.card.cancelTransfer')}
                      onClick={() => onCancelTransfer(index)}
                      style={{ width: '1.4rem', height: '1.4rem' }}
                    />
                  )}
                </>
              )}
            </div>
          </div>
          <div className={`text-xl font-bold mb-1 word-break-break-word ${isCompleted ? 'line-through text-gray-400' : ''}`}>
            <span>{item.title}</span>
          </div>
        </div>
        <div className="comic-button-group w-full sm:w-auto self-stretch sm:self-center mt-2 sm:mt-0">
          <button
            type="button"
            className="comic-group-btn"
            title={t('timeline.card.comments')}
            onClick={() => {
              setDetailsOpen(true);
              setShowCommentForm(true);
              setTimeout(() => {
                commentInputRef.current?.scrollIntoView({ behavior: 'smooth' });
              }, 100);
            }}
          >
            <i className="pi pi-comment text-base"></i>
            {commentsCount > 0 && (
              <span className="ml-1 text-xs font-bold text-blue-400">
                {commentsCount}
              </span>
            )}
          </button>

          {!item.systemKey && (
            <button
              type="button"
              className={`comic-group-btn ${isPinned ? 'comic-group-btn-active-yellow' : ''}`}
              title={isPinned ? t('timeline.card.unpin') : t('timeline.card.pin')}
              onClick={() => onTogglePinned(index)}
            >
              <i className={isPinned ? 'mdi mdi-pin text-lg' : 'mdi mdi-pin-outline text-lg'}></i>
            </button>
          )}

          <button
            type="button"
            className={`comic-group-btn ${hasUpvoted ? 'comic-group-btn-active-yellow' : ''}`}
            title={hasUpvoted ? t('timeline.card.removeUpvote') : t('timeline.card.upvote')}
            onClick={() => onToggleUpvote(index)}
          >
            <i className={`pi ${hasUpvoted ? 'pi-thumbs-up-fill' : 'pi-thumbs-up'} text-base`}></i>
            {upvoteCount > 0 && (
              <span className={`ml-1 text-xs font-bold ${hasUpvoted ? 'text-black' : 'text-yellow-400'}`}>
                {upvoteCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className={`comic-group-btn ${isCompleted ? 'comic-group-btn-active-green' : ''}`}
            title={isCompleted ? t('timeline.card.markOpen') : t('timeline.card.markDone')}
            onClick={() => onToggleCompleted(index)}
          >
            <i className={`pi ${isCompleted ? 'pi-check-circle' : 'pi-circle'} text-base`}></i>
          </button>

          <button
            type="button"
            disabled={!isItemCreator}
            className="comic-group-btn"
            title={isItemCreator ? t('timeline.card.transfer') : t('timeline.card.transferCreatorOnly')}
            onClick={() => {
              if (isItemCreator && onOpenTransferModal) onOpenTransferModal(index);
            }}
            data-testid={`transfer-item-${index}`}
          >
            <i className="pi pi-share-alt text-base"></i>
          </button>

          <button
            type="button"
            disabled={!isItemCreator}
            className="comic-group-btn"
            title={isItemCreator ? t('timeline.card.edit') : t('timeline.card.editCreatorOnly')}
            onClick={() => {
              if (isItemCreator) onEdit(index);
            }}
          >
            <i className="pi pi-pencil text-base"></i>
          </button>

          <button
            type="button"
            disabled={!isItemCreator}
            className="comic-group-btn comic-group-btn-danger"
            title={isItemCreator ? t('timeline.card.delete') : t('timeline.card.deleteCreatorOnly')}
            onClick={() => {
              if (isItemCreator) onDelete(index);
            }}
          >
            <i className="pi pi-trash text-base"></i>
          </button>
        </div>
      </div>

      {/* Poll / Abstimmung Ergebnisse auf der Karte */}
      {item.poll && item.poll.options && item.poll.options.length > 0 && (
        <div className="mt-3 pt-3 border-top-1 border-gray-700">
          <div className="flex align-items-center justify-content-between mb-2 flex-wrap gap-2">
            <div className="flex align-items-center gap-2">
              <i className="pi pi-chart-bar text-yellow-500 text-base font-bold" />
              <span className="font-bold text-white text-sm sm:text-base">
                {item.poll.question?.trim() || t('timeline.card.pollFallback')}
              </span>
            </div>
            <Button
              label={t('timeline.card.vote')}
              icon="pi pi-check-square"
              onClick={() => onOpenVoteModal(index)}
              className="p-button-warning comic-button p-button-xs font-bold py-1 px-2 text-xs"
            />
          </div>

          <div className="flex flex-column gap-3 mt-3">
            {item.poll.options.map((opt) => {
              const totalVotesCount = item.poll!.options.reduce((sum, o) => sum + (o.votes?.length || 0), 0);
              const optionVotesCount = opt.votes?.length || 0;
              const percentage = totalVotesCount > 0 ? Math.round((optionVotesCount / totalVotesCount) * 100) : 0;
              return (
                <div key={opt.id} className="flex flex-column gap-1">
                  <div className="flex justify-content-between align-items-center text-xs text-gray-200 font-bold">
                    <span>{opt.text}</span>
                    <span className="text-yellow-400 font-bold">
                      {t('timeline.card.votes', { count: optionVotesCount })} ({percentage}%)
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full border-round overflow-hidden relative" style={{ height: '16px', border: '2px solid #000000', backgroundColor: '#111827' }}>
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: '#eab308',
                        height: '100%',
                        minWidth: percentage > 0 ? '8px' : '0px',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)',
                        transition: 'width 0.4s ease-in-out',
                      }}
                    />
                  </div>

                  {/* Voter Name Chips in Button Style with Person Card Color */}
                  {opt.votes && opt.votes.length > 0 && (
                    <div className="flex align-items-center gap-2 mt-1 flex-wrap">
                      {opt.votes.map((voterId, vIdx) => {
                        const { attendee, color } = getAttendeeColor(attendees, voterId, vIdx);
                        const voterName = attendee ? attendee.name : voterId;

                        return (
                          <PersonChip
                            key={voterId}
                            name={voterName}
                            avatarUrl={attendee?.avatarUrl}
                            color={color}
                            size="sm"
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Centered Details Toggle Button */}
      {hasDetails && (
        <div className="flex justify-content-center mt-3">
          <Button
            label={t('timeline.card.details')}
            icon={detailsOpen ? 'pi pi-angle-up' : 'pi pi-angle-down'}
            iconPos="right"
            onClick={() => setDetailsOpen((o) => !o)}
            className="comic-button-secondary text-xs py-1 px-3 font-bold"
          />
        </div>
      )}

      {/* Details are only rendered in the DOM when opened — avoids heavy MDXEditor instances */}
      {(hasDetails || showCommentForm) && detailsOpen && (
        <div className="agenda-details-container mt-3 pt-3 border-top-1 border-gray-700 text-gray-300 line-height-3">
          <div className="flex flex-column md:flex-row gap-4 align-items-start justify-content-between">
            {/* Links: Details-Text */}
            <div className="flex-1 min-w-0">
              {item.description && (
                <MDXEditor
                  markdown={item.description}
                  readOnly
                  plugins={READONLY_PLUGINS}
                />
              )}
              {item.upvotes && item.upvotes.length > 0 && (
                <div className={`flex align-items-center gap-2 flex-wrap ${item.description ? 'mt-3 pt-3 border-top-1 border-gray-700' : ''}`}>
                  <span className="text-xs font-bold text-gray-300 flex align-items-center gap-2 mr-2">
                    <i className="pi pi-thumbs-up text-yellow-400 text-sm" />
                    <span>{t('timeline.card.upvotedBy')}</span>
                  </span>
                  {item.upvotes.map((voterId, vIdx) => {
                    const { attendee, color } = getAttendeeColor(attendees, voterId, vIdx);
                    const voterName = attendee ? attendee.name : voterId;

                    return (
                      <PersonChip
                        key={voterId}
                        name={voterName}
                        avatarUrl={attendee?.avatarUrl}
                        color={color}
                        size="sm"
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Rechts: Bilder Gallery (unverzerrt & skaliert) */}
            {(() => {
              const itemImages = (item.imageUrls && item.imageUrls.length > 0)
                ? item.imageUrls
                : (item.imageUrl ? [item.imageUrl] : []);
              if (itemImages.length === 0) return null;

              return (
                <div className="flex-shrink-0 w-full md:w-auto p-1 self-center md:self-start">
                  <div className={`flex gap-2 flex-wrap justify-content-center ${itemImages.length > 1 ? 'max-w-20rem' : ''}`}>
                    {itemImages.map((imgUrl, imgIdx) => (
                      <div
                        key={imgIdx}
                        className="border-round-lg overflow-hidden bg-black-alpha-40 border-1 border-gray-700 relative p-1"
                      >
                        <img
                          src={imgUrl}
                          alt={t('timeline.card.imageAlt', { title: item.title, n: imgIdx + 1 })}
                          className="h-auto border-round cursor-pointer hover:opacity-90 transition-opacity"
                          style={{
                            maxHeight: itemImages.length === 1 ? '220px' : '110px',
                            maxWidth: itemImages.length === 1 ? '280px' : '130px',
                            width: 'auto',
                            objectFit: 'contain',
                            display: 'block',
                            margin: '0 auto'
                          }}
                          loading="lazy"
                          onClick={() => onPreviewImage(imgUrl)}
                          title={t('timeline.card.clickToEnlarge')}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Kommentare Sektion in Details */}
          <div className="mt-4 pt-3 border-top-1 border-gray-700" ref={commentInputRef}>
            <div className="flex align-items-center justify-content-between mb-3">
              <span className="font-bold text-white text-sm flex align-items-center gap-2">
                <i className="pi pi-comments text-yellow-400" />
                <span>{t('timeline.comments.heading', { n: commentsCount })}</span>
              </span>
            </div>

            {/* Kommentar-Liste */}
            {commentsList.length > 0 && (
              <div className="flex flex-column gap-2 mb-3">
                {commentsList.map((comment) => {
                  const commentAuthorData = getCommentAuthorData(comment);
                  const isCommentAuthor =
                    currentUserId &&
                    (comment.createdBy === currentUserId ||
                      (currentUser?.name && comment.author?.trim().toLowerCase() === currentUser.name.trim().toLowerCase()) ||
                      isCreator);

                  return (
                    <div key={comment.id} className="pt-2 pb-3.5 border-bottom-1 border-gray-700 relative">
                      <div className="flex align-items-center justify-content-between mb-2">
                        <div className="flex align-items-center gap-2 flex-wrap">
                          <PersonChip
                            name={comment.author}
                            avatarUrl={commentAuthorData.attendee?.avatarUrl}
                            color={commentAuthorData.chipColor}
                            size="xs"
                          />
                          <span className="text-xs text-gray-400">
                            {new Date(comment.createdAt).toLocaleString(intlLocale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        {isCommentAuthor && (
                          <Button
                            icon="pi pi-trash text-xs"
                            rounded
                            text
                            className="text-gray-400 hover:text-red-400 p-0"
                            title={t('timeline.comments.delete')}
                            onClick={() => onDeleteComment(index, comment.id)}
                          />
                        )}
                      </div>

                      {comment.text && (
                        <p className="my-1.5 text-sm text-gray-200 word-break-break-word whitespace-pre-wrap">{comment.text.replace(`**${SESSION_NOTE_STORED_PREFIX}**`, `**${t('live.notes.storedPrefix')}**`)}</p>
                      )}

                      {/* Anhänge (Bilder & PDFs) */}
                      {comment.attachments && comment.attachments.length > 0 && (
                        <div className="flex gap-2 flex-wrap mt-2.5 mb-1">
                          {comment.attachments.map((att, attIdx) => (
                            <div key={attIdx} className="border-round overflow-hidden bg-black-alpha-60 p-1 flex align-items-center gap-2">
                              {att.type === 'image' || att.url.startsWith('data:image/') ? (
                                <img
                                  src={att.url}
                                  alt={att.name}
                                  className="max-h-6rem border-round cursor-pointer hover:opacity-90"
                                  onClick={() => onPreviewImage(att.url)}
                                />
                              ) : (
                                <a
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex align-items-center gap-2 text-xs text-yellow-400 hover:underline p-1 bg-yellow-900-alpha-30 border-round"
                                >
                                  <i className="pi pi-file-pdf text-red-400 text-lg" />
                                  <span>{t('timeline.comments.openPdf', { name: att.name })}</span>
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Emoji Reaktionen Bar */}
                      <div className="flex align-items-center gap-1 mt-2.5 mb-1 flex-wrap">
                        {['👍', '❤️', '😂', '🎉', '🚀', '💡'].map((emoji) => {
                          const reaction = (comment.reactions || []).find((r) => r.emoji === emoji);
                          const userReacted = currentUserId && (reaction?.users || []).includes(currentUserId);
                          const count = reaction?.users?.length || 0;

                          return (
                            <button
                              key={emoji}
                              type="button"
                              className={`cursor-pointer border-none border-round px-1.5 py-0.5 text-xs flex align-items-center gap-1 transition-colors ${
                                userReacted
                                  ? 'bg-yellow-500-alpha-20 text-yellow-400 font-bold'
                                  : 'bg-transparent text-gray-400 hover:text-white hover:bg-white-alpha-10'
                              }`}
                              style={{ border: 'none' }}
                              onClick={() => onToggleCommentReaction(index, comment.id, emoji)}
                            >
                              <span>{emoji}</span>
                              {count > 0 && <span>{count}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Kommentar hinzufügen Button / Formular */}
            <div className="mt-2">
              {!showCommentForm ? (
                <Button
                  label={t('timeline.comments.add')}
                  icon="pi pi-plus"
                  className="comic-button-secondary p-button-sm font-bold"
                  onClick={() => setShowCommentForm(true)}
                />
              ) : (
                <div className="flex flex-column gap-2 mt-2">
                  <InputTextarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={t('timeline.comments.placeholder')}
                    rows={2}
                    autoResize
                    className="comic-input text-white text-sm p-2 w-full"
                  />

                  {/* Anhänge Vorschau */}
                  {commentAttachments.length > 0 && (
                    <div className="flex gap-2 flex-wrap bg-gray-900 p-2 border-round">
                      {commentAttachments.map((att, idx) => (
                        <div key={idx} className="relative bg-black-alpha-60 p-1 border-round flex align-items-center gap-2">
                          <span className="text-xs text-white truncate max-w-10rem">{att.name}</span>
                          <Button
                            icon="pi pi-times"
                            rounded
                            text
                            className="text-red-400 p-0"
                            style={{ width: '1rem', height: '1rem' }}
                            onClick={() => setCommentAttachments((prev) => prev.filter((_, i) => i !== idx))}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {commentError && (
                    <div className="text-red-400 text-xs flex align-items-center gap-1">
                      <i className="pi pi-exclamation-circle" />
                      <span>{commentError}</span>
                    </div>
                  )}

                  <div className="flex justify-content-between align-items-center flex-wrap gap-2 mt-1">
                    <div>
                      <input
                        type="file"
                        accept="application/pdf"
                        id={`comment-file-upload-${index}`}
                        className="hidden"
                        multiple
                        onChange={handleCommentFileChange}
                      />
                      <label
                        htmlFor={`comment-file-upload-${index}`}
                        className="p-button comic-button-secondary p-button-sm cursor-pointer flex align-items-center gap-1 text-xs font-bold py-2 px-3"
                      >
                        <i className="pi pi-paperclip" />
                        <span>{t('timeline.comments.attachPdf')}</span>
                      </label>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        label={t('timeline.comments.cancel')}
                        className="comic-button-secondary p-button-sm"
                        onClick={() => {
                          setShowCommentForm(false);
                          setCommentText('');
                          setCommentAttachments([]);
                          setCommentError('');
                        }}
                      />
                      <Button
                        label={t('timeline.comments.submit')}
                        icon="pi pi-send"
                        className="p-button-warning comic-button p-button-sm font-bold"
                        disabled={!commentText.trim() && commentAttachments.length === 0}
                        onClick={submitComment}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

// ─── Main Component ────────────────────────────────────────────────────────
export default function AgendaTimeline({
  agenda,
  items,
  attendees = [],
  currentUser,
  isCreator = true,
  onUpdate,
  onUpdateAgenda,
  onStartLiveMeeting,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [newUrlInput, setNewUrlInput] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [selectedPreviewImage, setSelectedPreviewImage] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<MDXEditorMethods>(null);
  const [editorKey, setEditorKey] = useState(0);
  // Remount the editor when the UI language changes so its toolbar and dialogs pick up the new texts
  const { t, i18n: editorI18n } = useTranslation();
  const [itemsCollapsed, toggleItems] = useCollapsedSection('items');
  const [sortMode, setSortMode] = useState<'date' | 'rating' | 'random'>(
    (agenda?.sortMode as any) || 'date'
  );
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(
    agenda?.sortOrder || 'asc'
  );

  // Poll creation & voting state
  const [enablePoll, setEnablePoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(() => [
    t('timeline.dialog.optionDefault', { n: 1 }),
    t('timeline.dialog.optionDefault', { n: 2 }),
  ]);
  const [pollAllowMultiple, setPollAllowMultiple] = useState(false);

  const [voteModalVisible, setVoteModalVisible] = useState(false);
  const [activeVoteIndex, setActiveVoteIndex] = useState<number | null>(null);

  // Transfer state
  const [transferModalVisible, setTransferModalVisible] = useState(false);
  const [activeTransferIndex, setActiveTransferIndex] = useState<number | null>(null);

  const openTransferModal = useCallback((index: number) => {
    setActiveTransferIndex(index);
    setTransferModalVisible(true);
  }, []);

  const handleTransferItem = useCallback(
    async (targetAttendee: any) => {
      if (activeTransferIndex === null) return;
      const targetId = targetAttendee.id || targetAttendee._id;
      const targetName = targetAttendee.name;
      const senderId = currentUser?.id || currentUser?._id;
      const senderName = currentUser?.name || 'Ersteller';

      const updatedItems = [...itemsRef.current];
      const targetItem = { ...updatedItems[activeTransferIndex] };
      targetItem.transferredTo = {
        toUserId: targetId,
        toUserName: targetName,
        fromUserId: senderId,
        fromUserName: senderName,
        status: 'pending',
        transferredAt: new Date().toISOString(),
      };
      targetItem.updatedAt = new Date().toISOString();
      updatedItems[activeTransferIndex] = targetItem;

      const auditLog = {
        action: 'Agendapunkt übertragen',
        user: senderName,
        details: `Agendapunkt "${targetItem.title}" an ${targetName} übertragen.`,
        timestamp: new Date(),
      };

      if (onUpdateAgenda) {
        await onUpdateAgenda({
          items: updatedItems,
          auditLogs: [...(agenda?.auditLogs || []), auditLog],
        });
      } else {
        await onUpdate(updatedItems);
      }
    },
    [activeTransferIndex, currentUser, agenda?.auditLogs, onUpdate, onUpdateAgenda]
  );

  const handleCancelTransfer = useCallback(
    async (index: number) => {
      const senderName = currentUser?.name || 'Ersteller';
      const updatedItems = [...itemsRef.current];
      const targetItem = { ...updatedItems[index] };
      const previousTarget = targetItem.transferredTo?.toUserName;
      targetItem.transferredTo = undefined;
      targetItem.updatedAt = new Date().toISOString();
      updatedItems[index] = targetItem;

      const auditLog = {
        action: 'Übertragung abgebrochen',
        user: senderName,
        details: `Übertragung von "${targetItem.title}"${previousTarget ? ` an ${previousTarget}` : ''} abgebrochen.`,
        timestamp: new Date(),
      };

      if (onUpdateAgenda) {
        await onUpdateAgenda({
          items: updatedItems,
          auditLogs: [...(agenda?.auditLogs || []), auditLog],
        });
      } else {
        await onUpdate(updatedItems);
      }
    },
    [currentUser, agenda?.auditLogs, onUpdate, onUpdateAgenda]
  );

  const openVoteModal = useCallback((index: number) => {
    setActiveVoteIndex(index);
    setVoteModalVisible(true);
  }, []);

  const handleVoteOnItem = useCallback(
    async (updatedPoll: IPoll) => {
      if (activeVoteIndex === null) return;
      const updatedItems = [...items];
      updatedItems[activeVoteIndex] = {
        ...updatedItems[activeVoteIndex],
        poll: updatedPoll,
        updatedAt: new Date().toISOString(),
      };
      await onUpdate(updatedItems);
    },
    [activeVoteIndex, items, onUpdate]
  );

  useEffect(() => {
    if (agenda?.sortMode) {
      setSortMode(agenda.sortMode);
    }
    if (agenda?.sortOrder) {
      setSortOrder(agenda.sortOrder);
    }
  }, [agenda?.sortMode, agenda?.sortOrder]);

  const currentUserId = useMemo(
    () => currentUser?.id || currentUser?._id || currentUser?.name,
    [currentUser]
  );

  const isClosed = useMemo(() => isAgendaClosedForItems(agenda), [agenda]);

  const isMeetingTimeReached = useMemo(() => {
    if (!agenda?.date) return true;
    try {
      const meetingDate = new Date(agenda.date);
      if (isNaN(meetingDate.getTime())) return true;
      if (agenda.time && typeof agenda.time === 'string' && agenda.time.includes(':')) {
        const [hours, minutes] = agenda.time.split(':').map(Number);
        if (!isNaN(hours) && !isNaN(minutes)) {
          meetingDate.setHours(hours, minutes, 0, 0);
        }
      }
      return Date.now() >= meetingDate.getTime();
    } catch {
      return true;
    }
  }, [agenda?.date, agenda?.time]);

  const toggleManualClose = useCallback(async () => {
    if (!isCreator) return;
    if (onUpdateAgenda) {
      await onUpdateAgenda({ isManuallyClosed: !isClosed });
    }
  }, [onUpdateAgenda, isClosed, isCreator]);

  const openNew = useCallback(() => {
    setTitle('');
    setDescription('');
    setImageUrls([]);
    setNewUrlInput('');
    setUploadError('');
    setEnablePoll(false);
    setPollQuestion('');
    setPollOptions([t('timeline.dialog.optionDefault', { n: 1 }), t('timeline.dialog.optionDefault', { n: 2 })]);
    setPollAllowMultiple(false);
    setEditingIndex(null);
    setShowDetails(false);
    setIsSaving(false);
    if (editorRef.current) {
      editorRef.current.setMarkdown('');
    } else {
      setEditorKey((k) => k + 1);
    }
    setVisible(true);
  }, [t]);

  const openEdit = useCallback(
    (index: number) => {
      const item = itemsRef.current[index];
      const newDesc = item.description || '';
      setTitle(item.title);
      setDescription(newDesc);
      const imgs = (item.imageUrls && item.imageUrls.length > 0)
        ? [...item.imageUrls]
        : (item.imageUrl ? [item.imageUrl] : []);
      setImageUrls(imgs);
      setNewUrlInput('');
      setUploadError('');
      setEditingIndex(index);
      setIsSaving(false);

      if (item.poll) {
        setEnablePoll(true);
        setPollQuestion(item.poll.question || '');
        setPollOptions(item.poll.options.map((o) => o.text));
        setPollAllowMultiple(!!item.poll.allowMultiple);
      } else {
        setEnablePoll(false);
        setPollQuestion('');
        setPollOptions([t('timeline.dialog.optionDefault', { n: 1 }), t('timeline.dialog.optionDefault', { n: 2 })]);
        setPollAllowMultiple(false);
      }

      setShowDetails(!!(item.description || imgs.length > 0 || item.poll));
      if (editorRef.current) {
        editorRef.current.setMarkdown(newDesc);
      } else {
        setEditorKey((k) => k + 1);
      }
      setVisible(true);
    },
    [t]
  );

  const handleImageFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setUploadError('');
      const files = e.target.files;
      if (!files || files.length === 0) return;

      const maxAllowed = 5 - imageUrls.length;
      if (maxAllowed <= 0) {
        setUploadError(t('timeline.dialog.errorMaxImages'));
        return;
      }

      const fileList = Array.from(files).slice(0, maxAllowed);
      let hasOverLimit = false;

      fileList.forEach((file) => {
        if (file.size > 10 * 1024 * 1024) {
          hasOverLimit = true;
          return;
        }
        const reader = new FileReader();
        reader.onload = (evt) => {
          const rawData = evt.target?.result as string;
          if (!rawData) return;
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;
            const maxDim = 800;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0, width, height);
            const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
            setImageUrls((prev) => (prev.length < 5 ? [...prev, compressedDataUrl] : prev));
          };
          img.src = rawData;
        };
        reader.readAsDataURL(file);
      });

      if (hasOverLimit) {
        setUploadError(t('timeline.dialog.errorImagesSkipped'));
      }
      e.target.value = '';
    },
    [imageUrls, t]
  );

  const handleAddUrlImage = useCallback(() => {
    setUploadError('');
    if (!newUrlInput.trim()) return;
    if (imageUrls.length >= 5) {
      setUploadError(t('timeline.dialog.errorMaxImages'));
      return;
    }
    setImageUrls((prev) => [...prev, newUrlInput.trim()]);
    setNewUrlInput('');
  }, [newUrlInput, imageUrls, t]);

  const toggleCompleted = useCallback(
    async (index: number) => {
      const updatedItems = [...itemsRef.current];
      updatedItems[index] = {
        ...updatedItems[index],
        completed: !updatedItems[index].completed,
        updatedAt: new Date().toISOString(),
      };
      await onUpdate(updatedItems);
    },
    [onUpdate]
  );

  const toggleUpvote = useCallback(
    async (index: number) => {
      if (!currentUserId) return;
      const updatedItems = [...itemsRef.current];
      const item = { ...updatedItems[index] };
      const upvotes = item.upvotes || [];
      item.upvotes = upvotes.includes(currentUserId)
        ? upvotes.filter((id: string) => id !== currentUserId)
        : [...upvotes, currentUserId];
      item.updatedAt = new Date().toISOString();
      updatedItems[index] = item;
      await onUpdate(updatedItems);
    },
    [onUpdate, currentUserId]
  );

  const togglePinned = useCallback(
    async (index: number) => {
      const updatedItems = [...itemsRef.current];
      updatedItems[index] = {
        ...updatedItems[index],
        pinned: !updatedItems[index].pinned,
        updatedAt: new Date().toISOString(),
      };
      await onUpdate(updatedItems);
    },
    [onUpdate]
  );

  const deleteItem = useCallback(
    async (index: number) => {
      const itemToDelete = items[index];
      if (itemToDelete) {
        const itemCreatedBy = itemToDelete.createdBy;
        const itemAuthor = itemToDelete.author;
        const currentUserId = currentUser?.id || currentUser?._id;
        const currentUserName = currentUser?.name?.trim().toLowerCase();

        const isTransferredAccepted =
          itemToDelete.transferredTo && itemToDelete.transferredTo.status === 'accepted';

        const isTransferredRecipient =
          isTransferredAccepted &&
          ((currentUserId && itemToDelete.transferredTo?.toUserId === currentUserId) ||
           (currentUserName && itemToDelete.transferredTo?.toUserName?.trim().toLowerCase() === currentUserName));

        const canDelete = isTransferredAccepted
          ? isTransferredRecipient
          : (isCreator ||
             !itemCreatedBy ||
             (currentUserId && itemCreatedBy === currentUserId) ||
             (currentUserName && itemAuthor?.trim().toLowerCase() === currentUserName) ||
             (currentUserName && itemCreatedBy?.trim().toLowerCase() === currentUserName));

        if (!canDelete) {
          return;
        }
      }
      const updatedItems = items.filter((_, i) => i !== index);
      await onUpdate(updatedItems);
    },
    [items, onUpdate, isCreator, currentUser]
  );

  const sortByDate = useCallback(async () => {
    if (agenda?.liveMeetingActive) return;
    const newOrder = sortMode === 'date' ? (sortOrder === 'asc' ? 'desc' : 'asc') : 'asc';
    setSortMode('date');
    setSortOrder(newOrder);

    const sorted = sortWithPinned(items, (a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return newOrder === 'asc' ? dateA - dateB : dateB - dateA;
    });
    await onUpdate(sorted);
    if (onUpdateAgenda) {
      await onUpdateAgenda({ sortMode: 'date', sortOrder: newOrder });
    }
  }, [agenda?.liveMeetingActive, items, onUpdate, onUpdateAgenda, sortMode, sortOrder]);

  const sortByRating = useCallback(async () => {
    if (agenda?.liveMeetingActive) return;
    const newOrder = sortMode === 'rating' ? (sortOrder === 'desc' ? 'asc' : 'desc') : 'desc';
    setSortMode('rating');
    setSortOrder(newOrder);

    const sorted = sortWithPinned(items, (a, b) => {
      const ratingA = a.upvotes?.length || 0;
      const ratingB = b.upvotes?.length || 0;
      return newOrder === 'desc' ? ratingB - ratingA : ratingA - ratingB;
    });
    await onUpdate(sorted);
    if (onUpdateAgenda) {
      await onUpdateAgenda({ sortMode: 'rating', sortOrder: newOrder });
    }
  }, [agenda?.liveMeetingActive, items, onUpdate, onUpdateAgenda, sortMode, sortOrder]);

  const sortRandomly = useCallback(async () => {
    if (agenda?.liveMeetingActive) return;
    setSortMode('random');
    const sorted = sortWithPinned(items, () => Math.random() - 0.5);
    await onUpdate(sorted);
    if (onUpdateAgenda) {
      await onUpdateAgenda({ sortMode: 'random', sortOrder });
    }
  }, [agenda?.liveMeetingActive, items, onUpdate, onUpdateAgenda, sortOrder]);

  const saveItem = useCallback(async () => {
    if (!title.trim() || isSaving) return;
    setIsSaving(true);
    try {
      const updatedItems = [...items];

      let pollData: IPoll | undefined = undefined;
      if (enablePoll) {
        const validOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
        if (validOptions.length >= 2) {
          const existingItem = editingIndex !== null ? items[editingIndex] : null;
          pollData = {
            question: pollQuestion.trim() || undefined,
            allowMultiple: pollAllowMultiple,
            options: validOptions.map((text, idx) => {
              const existingOpt = existingItem?.poll?.options?.find((o) => o.text === text);
              return {
                id: existingOpt?.id || `opt_${Date.now()}_${idx}`,
                text,
                votes: existingOpt?.votes || [],
              };
            }),
          };
        }
      }

      const mainImageUrl = imageUrls[0] || '';

      if (editingIndex !== null) {
        updatedItems[editingIndex] = {
          ...updatedItems[editingIndex],
          title,
          description,
          imageUrl: mainImageUrl,
          imageUrls,
          poll: pollData,
          updatedAt: new Date().toISOString(),
        };
      } else {
        const authorName = currentUser?.name || 'Unbekannt';
        const createdById = currentUser?.id || currentUser?._id || authorName;
        updatedItems.push({
          id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          title,
          description,
          imageUrl: mainImageUrl,
          imageUrls,
          poll: pollData,
          author: authorName,
          createdBy: createdById,
          completed: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      await onUpdate(updatedItems);
      setVisible(false);
    } catch (err) {
      console.error('Failed to save agenda item:', err);
    } finally {
      setIsSaving(false);
    }
  }, [
    title,
    description,
    imageUrls,
    enablePoll,
    pollQuestion,
    pollOptions,
    pollAllowMultiple,
    editingIndex,
    items,
    currentUser,
    onUpdate,
    isSaving,
  ]);

  // Stable marker renderer — avoids O(n²) indexOf
  const customizedMarker = useCallback(
    (item: AgendaItem, index: number) => {
      const isCompleted = !!item.completed;
      const isPinned = !!item.pinned;
      return (
        <span
          onClick={() => toggleCompleted(index)}
          className="flex w-2rem h-2rem align-items-center justify-content-center border-circle z-1 shadow-1 cursor-pointer transition-transform hover:scale-110"
          style={{ backgroundColor: isPinned ? '#f59e0b' : '#eab308' }}
          title={isCompleted ? t('timeline.card.markOpen') : t('timeline.card.markDone')}
        >
          {isCompleted ? (
            <i className="pi pi-check text-gray-900 font-bold"></i>
          ) : isPinned ? (
            <i className="mdi mdi-pin text-gray-900 font-bold" style={{ fontSize: '0.9rem' }}></i>
          ) : (
            <span
              className="border-circle"
              style={{ width: '0.65rem', height: '0.65rem', backgroundColor: '#111827', display: 'block' }}
            />
          )}
        </span>
      );
    },
    [toggleCompleted, t]
  );

  const handleAddComment = useCallback(
    async (itemIndex: number, text: string, attachments: IAttachment[]) => {
      const authorName = currentUser?.name || 'Unbekannt';
      const createdById = currentUser?.id || currentUser?._id || authorName;

      const newComment: IComment = {
        id: `comment_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        author: authorName,
        createdBy: createdById,
        text,
        attachments,
        reactions: [],
        createdAt: new Date().toISOString(),
      };

      const updatedItems = [...itemsRef.current];
      const targetItem = { ...updatedItems[itemIndex] };
      targetItem.comments = [...(targetItem.comments || []), newComment];
      targetItem.updatedAt = new Date().toISOString();
      updatedItems[itemIndex] = targetItem;

      // Combine items + auditLogs into ONE PUT call to avoid race conditions
      const auditLog = {
        action: 'Kommentar hinzugefügt',
        user: authorName,
        details: `Kommentar zu "${targetItem.title}": "${text.substring(0, 40)}${text.length > 40 ? '...' : ''}"`,
        timestamp: new Date(),
      };
      if (onUpdateAgenda) {
        await onUpdateAgenda({
          items: updatedItems,
          auditLogs: [...(agenda?.auditLogs || []), auditLog],
        });
      } else {
        await onUpdate(updatedItems);
      }
    },
    [currentUser, agenda?.auditLogs, onUpdate, onUpdateAgenda]
  );

  const handleDeleteComment = useCallback(
    async (itemIndex: number, commentId: string) => {
      const authorName = currentUser?.name || 'Unbekannt';
      const updatedItems = [...itemsRef.current];
      const targetItem = { ...updatedItems[itemIndex] };
      targetItem.comments = (targetItem.comments || []).filter((c) => c.id !== commentId);
      targetItem.updatedAt = new Date().toISOString();
      updatedItems[itemIndex] = targetItem;

      // Combine items + auditLogs into ONE PUT call to avoid race conditions
      const auditLog = {
        action: 'Kommentar gelöscht',
        user: authorName,
        details: `Kommentar in "${targetItem.title}" wurde gelöscht.`,
        timestamp: new Date(),
      };
      if (onUpdateAgenda) {
        await onUpdateAgenda({
          items: updatedItems,
          auditLogs: [...(agenda?.auditLogs || []), auditLog],
        });
      } else {
        await onUpdate(updatedItems);
      }
    },
    [currentUser, agenda?.auditLogs, onUpdate, onUpdateAgenda]
  );

  const handleToggleCommentReaction = useCallback(
    async (itemIndex: number, commentId: string, emoji: string) => {
      const uid = currentUserId;
      if (!uid) return;
      const authorName = currentUser?.name || 'Unbekannt';

      const updatedItems = [...itemsRef.current];
      const targetItem = { ...updatedItems[itemIndex] };
      const comments = [...(targetItem.comments || [])];
      const cIdx = comments.findIndex((c) => c.id === commentId);
      if (cIdx === -1) return;

      const comment = { ...comments[cIdx] };
      const reactions = [...(comment.reactions || [])];
      const rIdx = reactions.findIndex((r) => r.emoji === emoji);

      if (rIdx !== -1) {
        const existingUsers = reactions[rIdx].users || [];
        const hasReacted = existingUsers.includes(uid);
        const updatedUsers = hasReacted
          ? existingUsers.filter((u) => u !== uid)
          : [...existingUsers, uid];

        if (updatedUsers.length > 0) {
          reactions[rIdx] = { ...reactions[rIdx], users: updatedUsers };
        } else {
          reactions.splice(rIdx, 1);
        }
      } else {
        reactions.push({ emoji, users: [uid] });
      }

      comment.reactions = reactions;
      comments[cIdx] = comment;
      targetItem.comments = comments;
      targetItem.updatedAt = new Date().toISOString();
      updatedItems[itemIndex] = targetItem;

      // Combine items + auditLogs into ONE PUT call to avoid race conditions
      const auditLog = {
        action: 'Emoji-Reaktion',
        user: authorName,
        details: `Emoji ${emoji} zu Kommentar von ${comment.author}`,
        timestamp: new Date(),
      };
      if (onUpdateAgenda) {
        await onUpdateAgenda({
          items: updatedItems,
          auditLogs: [...(agenda?.auditLogs || []), auditLog],
        });
      } else {
        await onUpdate(updatedItems);
      }
    },
    [currentUserId, currentUser, agenda?.auditLogs, onUpdate, onUpdateAgenda]
  );

  // Stable content renderer — index comes directly from PrimeReact, no indexOf needed
  const customizedContent = useCallback(
    (item: AgendaItem, index: number) => (
      <AgendaCard
        key={item._id || item.id || `item_${index}`}
        item={item}
        index={index}
        currentUserId={currentUserId}
        currentUser={currentUser}
        attendees={attendees}
        isCreator={isCreator}
        onToggleCompleted={toggleCompleted}
        onToggleUpvote={toggleUpvote}
        onTogglePinned={togglePinned}
        onDelete={deleteItem}
        onEdit={openEdit}
        onPreviewImage={setSelectedPreviewImage}
        onOpenVoteModal={openVoteModal}
        onOpenTransferModal={openTransferModal}
        onCancelTransfer={handleCancelTransfer}
        onAddComment={handleAddComment}
        onDeleteComment={handleDeleteComment}
        onToggleCommentReaction={handleToggleCommentReaction}
      />
    ),
    [
      currentUserId,
      currentUser,
      attendees,
      isCreator,
      toggleCompleted,
      toggleUpvote,
      togglePinned,
      deleteItem,
      openEdit,
      openVoteModal,
      openTransferModal,
      handleCancelTransfer,
      handleAddComment,
      handleDeleteComment,
      handleToggleCommentReaction,
    ]
  );

  const totalCount = items?.length || 0;
  const completedCount = useMemo(
    () => (items || []).filter((i) => i.completed).length,
    [items]
  );

  return (
    <div className={itemsCollapsed ? 'mb-0' : 'mb-6'}>
      <div className={`flex align-items-start gap-2 ${itemsCollapsed ? 'mb-0' : 'mb-4'}`}>
        <div className="flex flex-column md:flex-row justify-content-between align-items-start md:align-items-center gap-3 flex-1 min-w-0">
          <div className="flex align-items-center gap-2 flex-wrap">
            <div className="flex align-items-center gap-2 cursor-pointer select-none" onClick={toggleItems} data-testid="section-heading-items">
              <i className="mdi mdi-format-list-checks text-yellow-500 text-2xl sm:text-3xl" style={{ textShadow: '2px 2px 0px #000' }} aria-hidden="true" />
              <h3 className="comic-font text-2xl sm:text-3xl m-0 text-yellow-500" style={{ textShadow: '2px 2px 0px #000' }}>{t('timeline.header.title')}</h3>
            </div>
            
            <span
              className="inline-flex align-items-center justify-content-center gap-2 text-xs sm:text-sm font-bold text-yellow-400 px-3"
              style={{
                height: '38px',
                backgroundColor: '#1f2937',
                border: '2px solid #000',
                boxShadow: '3px 3px 0px #000',
                borderRadius: '8px',
                boxSizing: 'border-box',
                lineHeight: 1
              }}
              title={t('timeline.header.progressTitle', { completed: completedCount, total: totalCount })}
            >
              <i className="pi pi-check-circle text-yellow-400 text-sm"></i>
              <span>{t('timeline.header.progress', { completed: completedCount, total: totalCount })}</span>
            </span>

            {onStartLiveMeeting && (() => {
              const isCompleted = agenda?.liveMeetingStatus === 'completed';
              const isResumable = !isCompleted && (agenda?.liveMeetingStatus === 'in_progress' || (agenda?.liveMeetingElapsedSeconds || 0) > 0 || agenda?.liveMeetingActive);

              if (isCompleted) {
                return (
                  <Button
                    label={t('timeline.header.meetingCompleted')}
                    icon="pi pi-check"
                    disabled
                    className="comic-button-secondary flex-shrink-0 flex align-items-center justify-content-center gap-2 font-bold px-3 text-xs sm:text-sm opacity-60 cursor-not-allowed"
                    style={{
                      height: '38px',
                      border: '2px solid #000',
                      boxShadow: '3px 3px 0px #000',
                      borderRadius: '8px',
                      boxSizing: 'border-box',
                      lineHeight: 1
                    }}
                    title={t('timeline.header.meetingCompletedTitle')}
                    data-testid="live-meeting-completed-btn"
                  />
                );
              }

              if (isResumable) {
                return (
                  <Button
                    label={t('timeline.header.resumeMeeting')}
                    icon="pi pi-play"
                    className="comic-button-warning flex-shrink-0 flex align-items-center justify-content-center gap-2 font-bold px-3 text-xs sm:text-sm"
                    style={{
                      height: '38px',
                      border: '2px solid #000',
                      boxShadow: '3px 3px 0px #000',
                      borderRadius: '8px',
                      boxSizing: 'border-box',
                      lineHeight: 1
                    }}
                    onClick={onStartLiveMeeting}
                    title={t('timeline.header.resumeMeetingTitle')}
                    data-testid="resume-live-meeting-btn"
                  />
                );
              }

              if (!isMeetingTimeReached) {
                const scheduledDateStr = agenda?.date ? new Date(agenda.date).toLocaleString(intlLocale(), { dateStyle: 'short', timeStyle: 'short' }) : '';
                return (
                  <Button
                    label={t('timeline.header.startMeeting')}
                    icon="pi pi-clock"
                    disabled
                    className="comic-button-secondary flex-shrink-0 flex align-items-center justify-content-center gap-2 font-bold px-3 text-xs sm:text-sm opacity-60 cursor-not-allowed"
                    style={{
                      height: '38px',
                      border: '2px solid #000',
                      boxShadow: '3px 3px 0px #000',
                      borderRadius: '8px',
                      boxSizing: 'border-box',
                      lineHeight: 1
                    }}
                    title={scheduledDateStr ? t('timeline.header.startMeetingNotYetAt', { date: scheduledDateStr }) : t('timeline.header.startMeetingNotYet')}
                    data-testid="start-live-meeting-disabled-btn"
                  />
                );
              }

              return (
                <Button
                  label={t('timeline.header.startMeeting')}
                  icon="pi pi-play"
                  className="comic-button-success flex-shrink-0 flex align-items-center justify-content-center gap-2 font-bold px-3 text-xs sm:text-sm"
                  style={{
                    height: '38px',
                    border: '2px solid #000',
                    boxShadow: '3px 3px 0px #000',
                    borderRadius: '8px',
                    boxSizing: 'border-box',
                    lineHeight: 1
                  }}
                  onClick={onStartLiveMeeting}
                  title={t('timeline.header.startMeetingTitle')}
                  data-testid="start-live-meeting-btn"
                />
              );
            })()}
          </div>

          {!itemsCollapsed && (
            <div className="flex gap-2 flex-wrap align-items-center justify-content-between w-full md:w-auto">
              {items && items.length > 1 && (
                <div className="flex gap-2 align-items-center">
                  <Button
                    onClick={sortByDate}
                    disabled={agenda?.liveMeetingActive}
                    className={sortMode === 'date' ? 'comic-button flex-shrink-0 flex align-items-center gap-1' : 'comic-button-secondary flex-shrink-0 flex align-items-center gap-1'}
                    title={
                      agenda?.liveMeetingActive
                        ? t('timeline.header.sortLocked')
                        : sortMode === 'date'
                        ? t('timeline.header.sortedByDate', { order: sortOrder === 'asc' ? t('timeline.header.oldestFirst') : t('timeline.header.newestFirst') })
                        : t('timeline.header.sortByDate')
                    }
                  >
                    <i className="pi pi-calendar"></i>
                    {sortMode === 'date' && (
                      <i className={`pi ${sortOrder === 'asc' ? 'pi-sort-amount-up-alt' : 'pi-sort-amount-down'} text-xs`}></i>
                    )}
                  </Button>
                  <Button
                    onClick={sortByRating}
                    disabled={agenda?.liveMeetingActive}
                    className={sortMode === 'rating' ? 'comic-button flex-shrink-0 flex align-items-center gap-1' : 'comic-button-secondary flex-shrink-0 flex align-items-center gap-1'}
                    title={
                      agenda?.liveMeetingActive
                        ? t('timeline.header.sortLocked')
                        : sortMode === 'rating'
                        ? t('timeline.header.sortedByRating', { order: sortOrder === 'desc' ? t('timeline.header.mostFirst') : t('timeline.header.fewestFirst') })
                        : t('timeline.header.sortByRating')
                    }
                  >
                    <i className="pi pi-thumbs-up"></i>
                    {sortMode === 'rating' && (
                      <i className={`pi ${sortOrder === 'desc' ? 'pi-sort-amount-down' : 'pi-sort-amount-up-alt'} text-xs`}></i>
                    )}
                  </Button>
                  <Button
                    onClick={sortRandomly}
                    disabled={agenda?.liveMeetingActive}
                    className={sortMode === 'random' ? 'comic-button flex-shrink-0 flex align-items-center' : 'comic-button-secondary flex-shrink-0 flex align-items-center'}
                    title={agenda?.liveMeetingActive ? t('timeline.header.sortLocked') : sortMode === 'random' ? t('timeline.header.sortedRandom') : t('timeline.header.sortRandom')}
                  >
                    <i className="mdi mdi-dice-multiple"></i>
                  </Button>
                </div>
              )}

              {items && items.length > 1 && isCreator && (
                <div className="border-left-2 border-gray-600 mx-1 align-self-center" style={{ height: '2.2rem' }} />
              )}

              {isCreator && (
                <div className="flex gap-2 flex-wrap ml-auto md:ml-0">
                  <Button
                    icon={isClosed ? 'pi pi-lock-open' : 'pi pi-lock'}
                    onClick={toggleManualClose}
                    className="comic-button-secondary flex-shrink-0"
                    title={isClosed ? t('timeline.header.reopenAgenda') : t('timeline.header.closeAgenda')}
                  />
                </div>
              )}
            </div>
          )}
        </div>
        <SectionCollapseToggle sectionId="items" label={t('timeline.header.title')} collapsed={itemsCollapsed} onToggle={toggleItems} />
      </div>

      {!itemsCollapsed && (
        <>
          {isClosed && (
            <div
              className="flex align-items-center justify-content-center gap-2 py-2 px-3 mb-3 border-round-lg"
              style={{ backgroundColor: 'rgba(234, 179, 8, 0.15)', border: '1px solid rgba(234, 179, 8, 0.4)' }}
            >
              <i className="pi pi-lock text-yellow-400 text-sm" />
              <span className="text-gray-200 text-xs sm:text-sm font-semibold">{t('timeline.header.closedBanner')}</span>
              <span className="text-gray-400 text-xs hidden sm:inline">{t('timeline.header.closedHint')}</span>
            </div>
          )}

          {items && items.length > 0 ? (
            <Timeline
              align="left"
              value={items}
              content={customizedContent}
              marker={customizedMarker}
              className="w-full"
            />
          ) : (
            <p className="text-gray-400 mb-4">{t('timeline.header.empty')}</p>
          )}
        </>
      )}

      {/* Floating Action Button (FAB) */}
      {!isClosed && (
        <div style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1000 }}>
          <Button
            icon="pi pi-plus text-2xl font-bold"
            onClick={openNew}
            className="p-button-warning comic-button border-circle flex align-items-center justify-content-center p-0 shadow-none"
            style={{ width: '3.75rem', height: '3.75rem' }}
            title={t('timeline.header.addItem')}
          />
        </div>
      )}

      {/* Edit / New Item Dialog */}
      <Dialog
        header={
          <div className="flex align-items-center gap-2">
            <i className="pi pi-bookmark text-yellow-400 text-xl" />
            <span>{editingIndex !== null ? t('timeline.dialog.editTitle') : t('timeline.dialog.newTitle')}</span>
          </div>
        }
        visible={visible}
        style={{ width: '96vw', maxWidth: '1200px' }}
        contentStyle={{ maxHeight: '82vh', overflowY: 'auto' }}
        onHide={() => {
          if (!isSaving) {
            setVisible(false);
          }
        }}
        onShow={() => {
          setTimeout(() => {
            titleInputRef.current?.focus();
          }, 50);
        }}
        className="glass-panel"
        modal
        blockScroll
      >
        <div className="flex flex-column gap-3 pt-3">
          <div className="p-inputgroup">
            <span className="p-inputgroup-addon bg-gray-700 border-gray-600"><i className="pi pi-bookmark"></i></span>
            <InputText ref={titleInputRef} placeholder={t('timeline.dialog.titlePlaceholder')} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus className="bg-gray-800 text-white border-gray-600" />
          </div>

          {/* Toggle Button for Details & Bild */}
          <div className="border-top-1 border-gray-700 pt-2 flex align-items-center">
            <Button
              icon={showDetails ? 'pi pi-chevron-up' : 'pi pi-chevron-down'}
              label={showDetails ? t('timeline.dialog.hideDetails') : t('timeline.dialog.showDetails')}
              text
              className="text-gray-400 hover:text-yellow-400 p-0 text-sm font-bold"
              onClick={() => setShowDetails(!showDetails)}
            />
          </div>

          {showDetails && (
            <div className="flex flex-column gap-3">
              {/* Bild Upload / URL Feld */}
              <div className="flex flex-column gap-2">
                <div className="flex align-items-center justify-content-between">
                  <label className="text-sm font-bold text-gray-300">
                    {t('timeline.dialog.images', { n: imageUrls.length })}
                  </label>
                </div>
                {uploadError && (
                  <div className="bg-red-900 border-1 border-red-500 text-white text-xs p-2 border-round flex align-items-center gap-2">
                    <i className="pi pi-exclamation-triangle text-red-300" />
                    <span>{uploadError}</span>
                  </div>
                )}
                {imageUrls.length < 5 && (
                  <div className="flex gap-2 align-items-center flex-wrap">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      id="agenda-image-upload"
                      className="hidden"
                      onChange={handleImageFileChange}
                    />
                    <label
                      htmlFor="agenda-image-upload"
                      className="p-button p-button-outlined p-button-warning cursor-pointer flex align-items-center gap-2 text-sm py-2 px-3 border-round"
                    >
                      <i className="pi pi-upload"></i>
                      <span>{imageUrls.length > 0 ? t('timeline.dialog.uploadMore') : t('timeline.dialog.uploadFromDevice')}</span>
                    </label>
                    <span className="text-gray-400 text-xs">{t('timeline.dialog.orUrl')}</span>
                    <InputText
                      placeholder="https://..."
                      value={newUrlInput}
                      onChange={(e) => setNewUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddUrlImage();
                        }
                      }}
                      className="bg-gray-800 text-white flex-1 text-sm p-2 border-gray-600"
                    />
                    <Button
                      type="button"
                      icon="pi pi-plus"
                      className="p-button-warning p-button-sm"
                      onClick={handleAddUrlImage}
                      title={t('timeline.dialog.addImageUrl')}
                    />
                  </div>
                )}

                {imageUrls.length > 0 && (
                  <div className="mt-2 border-round overflow-hidden bg-black-alpha-40 p-2 border-1 border-gray-700 flex gap-2 flex-wrap">
                    {imageUrls.map((url, idx) => (
                      <div
                        key={idx}
                        className="relative border-round overflow-hidden bg-black-alpha-60 p-1 flex align-items-center justify-content-center"
                        style={{ width: '80px', height: '80px' }}
                      >
                        <img src={url} alt={t('timeline.dialog.previewAlt', { n: idx + 1 })} className="max-w-full max-h-full object-contain border-round" />
                        <Button
                          type="button"
                          icon="pi pi-times"
                          rounded
                          severity="danger"
                          className="absolute top-0 right-0 p-1"
                          style={{ width: '1.25rem', height: '1.25rem', fontSize: '0.65rem' }}
                          title={t('timeline.dialog.removeImage')}
                          onClick={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-column gap-2">
                <label className="text-sm font-bold text-gray-300">{t('timeline.dialog.details')}</label>
                <MDXEditor
                  key={`${editorKey}-${editorI18n.language}`}
                  ref={editorRef}
                  markdown={description}
                  onChange={(newMarkdown) => setDescription(newMarkdown)}
                  placeholder={t('timeline.dialog.detailsPlaceholder')}
                  plugins={EDITOR_PLUGINS}
                  translation={editorTranslation}
                />
              </div>

              {/* Abstimmung / Umfrage Erstellbereich */}
              <div className="border-top-1 border-gray-700 pt-3 flex flex-column gap-2">
                <div className="flex align-items-center justify-content-between flex-wrap gap-2">
                  <label className="text-sm font-bold text-gray-300 flex align-items-center gap-2">
                    <i className="pi pi-chart-bar text-yellow-500 text-base" />
                    <span>{t('timeline.dialog.pollHeading')}</span>
                  </label>
                  <Button
                    icon={enablePoll ? 'pi pi-check-square' : 'pi pi-plus'}
                    label={enablePoll ? t('timeline.dialog.removePoll') : t('timeline.dialog.addPoll')}
                    type="button"
                    className={enablePoll ? 'p-button-danger p-button-text p-0 text-xs font-bold' : 'comic-button-secondary p-button-xs py-1 px-2 text-xs font-bold'}
                    onClick={() => {
                      if (enablePoll) {
                        setEnablePoll(false);
                      } else {
                        setEnablePoll(true);
                        if (pollOptions.length < 2) {
                          setPollOptions([t('timeline.dialog.optionDefault', { n: 1 }), t('timeline.dialog.optionDefault', { n: 2 })]);
                        }
                      }
                    }}
                  />
                </div>

                {enablePoll && (
                  <div className="bg-gray-800 p-3 border-round-xl border-1 border-gray-700 flex flex-column gap-3 mt-1">
                    <div>
                      <label className="text-xs font-bold text-gray-400 block mb-1">
                        {t('timeline.dialog.pollQuestionLabel')}
                      </label>
                      <InputText
                        placeholder={title || t('timeline.dialog.pollQuestionPlaceholder')}
                        value={pollQuestion}
                        onChange={(e) => setPollQuestion(e.target.value)}
                        className="comic-input text-white text-sm w-full py-2 px-3"
                      />
                    </div>

                    <div className="flex flex-column gap-2">
                      <label className="text-xs font-bold text-gray-400 block">{t('timeline.dialog.pollOptionsLabel')}</label>
                      {pollOptions.map((optText, idx) => (
                        <div key={idx} className="flex align-items-center gap-2">
                          <span className="text-xs font-bold text-yellow-500 w-1rem text-center">{idx + 1}.</span>
                          <InputText
                            placeholder={t('timeline.dialog.optionDefault', { n: idx + 1 })}
                            value={optText}
                            onChange={(e) => {
                              const newOpts = [...pollOptions];
                              newOpts[idx] = e.target.value;
                              setPollOptions(newOpts);
                            }}
                            className="comic-input text-white text-sm flex-1 py-1 px-2"
                          />
                          {pollOptions.length > 2 && (
                            <Button
                              icon="pi pi-trash"
                              type="button"
                              rounded
                              text
                              className="text-red-400 p-1"
                              onClick={() => {
                                setPollOptions(pollOptions.filter((_, i) => i !== idx));
                              }}
                            />
                          )}
                        </div>
                      ))}

                      <Button
                        icon="pi pi-plus"
                        label={t('timeline.dialog.addOption')}
                        type="button"
                        className="comic-button-secondary p-button-xs align-self-start mt-1 text-xs font-bold"
                        onClick={() => setPollOptions([...pollOptions, t('timeline.dialog.optionDefault', { n: pollOptions.length + 1 })])}
                      />
                    </div>

                    <div
                      className="flex align-items-center gap-2 pt-2 border-top-1 border-gray-700 cursor-pointer"
                      onClick={() => setPollAllowMultiple((m) => !m)}
                    >
                      <Checkbox
                        inputId="pollAllowMultiple"
                        checked={pollAllowMultiple}
                        onChange={() => {}}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <label htmlFor="pollAllowMultiple" className="text-xs text-gray-300 cursor-pointer font-bold select-none">
                        {t('timeline.dialog.allowMultiple')}
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex gap-2 mt-3">
            {editingIndex !== null && (
              <Button
                label={t('timeline.dialog.delete')}
                icon="pi pi-trash"
                disabled={isSaving}
                onClick={async () => {
                  await deleteItem(editingIndex);
                  setVisible(false);
                }}
                className="p-button-danger p-button-outlined flex-1"
              />
            )}
            <Button
              label={t('timeline.dialog.save')}
              icon="pi pi-check"
              loading={isSaving}
              onClick={saveItem}
              className="p-button-warning flex-1"
              disabled={!title.trim()}
            />
          </div>
        </div>
      </Dialog>

      {/* Lightbox Modal for enlarged image */}
      <Dialog
        visible={!!selectedPreviewImage}
        onHide={() => setSelectedPreviewImage(null)}
        header={
          <div className="flex align-items-center gap-2">
            <i className="pi pi-image text-yellow-400 text-xl" />
            <span>{t('timeline.lightbox.title')}</span>
          </div>
        }
        style={{ width: '90vw', maxWidth: '1200px' }}
        className="glass-panel"
        modal
        blockScroll
      >
        {selectedPreviewImage && (
          <div className="flex justify-content-center p-2">
            <img src={selectedPreviewImage} alt={t('timeline.lightbox.alt')} className="w-full h-full object-contain max-h-80vh border-round-lg" />
          </div>
        )}
      </Dialog>

      {/* Voting Modal */}
      {activeVoteIndex !== null && items[activeVoteIndex]?.poll && (
        <PollVoteModal
          visible={voteModalVisible}
          onHide={() => {
            setVoteModalVisible(false);
            setActiveVoteIndex(null);
          }}
          itemTitle={items[activeVoteIndex].title}
          poll={items[activeVoteIndex].poll}
          currentUserId={currentUserId || currentUser?.name || 'Unbekannt'}
          onVote={handleVoteOnItem}
        />
      )}

      {/* Transfer Item Modal */}
      {activeTransferIndex !== null && items[activeTransferIndex] && (
        <TransferItemModal
          visible={transferModalVisible}
          onHide={() => {
            setTransferModalVisible(false);
            setActiveTransferIndex(null);
          }}
          itemTitle={items[activeTransferIndex].title}
          attendees={attendees}
          currentUserId={currentUserId}
          currentUserName={currentUser?.name}
          onTransfer={handleTransferItem}
        />
      )}
    </div>
  );
}
