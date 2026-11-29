import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  BookOpen,
  Check,
  Globe,
  IndianRupee,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  PackagePlus,
  PhoneOff,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AudioWaveform } from './AudioWaveform';
import {
  formatRupees,
  getCopy,
  getLanguageOption,
  LANGUAGE_OPTIONS,
} from '../lib/i18n';
import { classifyLiveMediaError } from '../lib/liveAudio';
import {
  LiveVoiceController,
  transcribeBlobWithGemini,
  type LiveVoiceState,
} from '../lib/liveSession';
import {
  buildConfirmationPrompt,
  buildFollowUpQuestion,
  normalizeDigitsAndNumbers,
} from '../lib/nlu';
import { speakText, stopSpeaking } from '../lib/speech';
import type {
  LanguageCode,
  ParsedCommand,
  ParsedLineItem,
  ShopSnapshot,
} from '../lib/types';

type AssistantStage =
  | 'idle'
  | 'processing'
  | 'clarifying'
  | 'confirming'
  | 'editing'
  | 'answering'
  | 'success'
  | 'error';

interface ConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface HomeVoiceViewProps {
  snapshot: ShopSnapshot;
  isOnline: boolean;
  pendingCount: number;
  voiceOutputEnabled: boolean;
  onToggleVoiceOutput: () => void;
  onChangeLanguage: (language: LanguageCode) => Promise<void>;
  onParseTranscript: (transcript: string) => Promise<ParsedCommand>;
  onConfirmCommand: (
    command: ParsedCommand,
  ) => Promise<{ savedOffline: boolean; spokenMessage: string; summaryText: string }>;
  onNavigateTab: (tab: 'home' | 'records' | 'shop', focusSection?: string) => void;
  prefillPrompt?: string | null;
  onClearPrefillPrompt?: () => void;
}

const TOOL_LABELS: Record<string, string> = {
  get_shop_summary: 'Checking today’s sales & credit...',
  get_inventory: 'Checking shop stock...',
  get_customer_credit: 'Checking customer credit...',
  calculate_business_math: 'Calculating totals...',
  propose_sale: 'Preparing sale confirmation...',
  propose_stock_addition: 'Preparing stock update...',
  propose_new_product: 'Preparing new item...',
  propose_credit_or_payment: 'Preparing credit entry...',
};

export function HomeVoiceView({
  snapshot,
  isOnline,
  pendingCount,
  voiceOutputEnabled,
  onToggleVoiceOutput,
  onChangeLanguage,
  onParseTranscript,
  onConfirmCommand,
  onNavigateTab,
  prefillPrompt,
  onClearPrefillPrompt,
}: HomeVoiceViewProps) {
  const { shop, summary, customers, products } = snapshot;
  const copy = getCopy(shop.language);
  const langOption = getLanguageOption(shop.language);

  // Structured command confirmation / clarification / offline text flow
  const [stage, setStage] = useState<AssistantStage>('idle');
  const [transcript, setTranscript] = useState('');
  const [parsed, setParsed] = useState<ParsedCommand | null>(null);
  const [assistantMessage, setAssistantMessage] = useState<string | null>(null);
  const [answerDetails, setAnswerDetails] = useState<string[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [showTextInput, setShowTextInput] = useState<boolean>(false);
  const [manualInput, setManualInput] = useState('');
  const [clarifyValue, setClarifyValue] = useState('');
  const [clarifyExtraPrice, setClarifyExtraPrice] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Gemini Live native audio-to-audio session state
  const [liveState, setLiveState] = useState<LiveVoiceState>('idle');
  const [audioLevel, setAudioLevel] = useState(0);
  const [micMuted, setMicMuted] = useState(false);
  const [micAudioConfirmed, setMicAudioConfirmed] = useState(false);
  const [toolActivity, setToolActivity] = useState<string | null>(null);
  const [liveSessionModel, setLiveSessionModel] = useState<string>('gemini-3.8-live');
  const [conversationTurns, setConversationTurns] = useState<ConversationTurn[]>([]);
  const [liveUserText, setLiveUserText] = useState('');
  const [liveAiText, setLiveAiText] = useState('');

  // Dedicated audio transcription (gemini-3.5-transcribe) state
  const [isRecordingNote, setIsRecordingNote] = useState(false);
  const [isTranscribingNote, setIsTranscribingNote] = useState(false);

  // Refs to prevent stale closures & guarantee clean teardown
  const liveControllerRef = useRef<LiveVoiceController | null>(null);
  const liveUserBufRef = useRef('');
  const liveAiBufRef = useRef('');
  const prevLanguageRef = useRef<LanguageCode>(shop.language);
  const voiceOutputRef = useRef<boolean>(voiceOutputEnabled);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const noteStreamRef = useRef<MediaStream | null>(null);
  const noteChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    voiceOutputRef.current = voiceOutputEnabled;
    liveControllerRef.current?.setSpeakerMuted(!voiceOutputEnabled);
    if (!voiceOutputEnabled) {
      stopSpeaking();
    }
  }, [voiceOutputEnabled]);

  const isLiveActive =
    liveState === 'connecting' ||
    liveState === 'listening' ||
    liveState === 'thinking' ||
    liveState === 'speaking' ||
    liveState === 'reconnecting';

  const commitTurnBuffer = useCallback((role: 'user' | 'assistant') => {
    if (role === 'user') {
      const text = liveUserBufRef.current.trim();
      if (text) {
        setConversationTurns((prev) => [
          ...prev.slice(-15),
          { id: `u-${Date.now()}-${Math.random()}`, role: 'user', text },
        ]);
        setTranscript(text);
      }
      liveUserBufRef.current = '';
      setLiveUserText('');
    } else {
      const text = liveAiBufRef.current.trim();
      if (text) {
        setConversationTurns((prev) => [
          ...prev.slice(-15),
          { id: `a-${Date.now()}-${Math.random()}`, role: 'assistant', text },
        ]);
      }
      liveAiBufRef.current = '';
      setLiveAiText('');
    }
  }, []);

  const stopLiveSession = useCallback(() => {
    const ctrl = liveControllerRef.current;
    if (ctrl) {
      ctrl.stop();
      liveControllerRef.current = null;
    }
    commitTurnBuffer('user');
    commitTurnBuffer('assistant');
    setLiveState('idle');
    setAudioLevel(0);
    setMicMuted(false);
    setMicAudioConfirmed(false);
    setToolActivity(null);
  }, [commitTurnBuffer]);

  const stopNoteRecorder = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    mediaRecorderRef.current = null;
    if (noteStreamRef.current) {
      for (const t of noteStreamRef.current.getTracks()) {
        t.stop();
      }
      noteStreamRef.current = null;
    }
    setIsRecordingNote(false);
  }, []);

  const startLiveSession = useCallback(
    async (targetLanguage?: LanguageCode) => {
      // Single active microphone session lock
      if (liveControllerRef.current?.isRunning()) {
        return;
      }
      stopNoteRecorder();
      stopSpeaking();
      setErrorText(null);
      setToolActivity(null);
      setMicMuted(false);
      setMicAudioConfirmed(false);

      const activeLang = targetLanguage ?? shop.language;

      const controller = new LiveVoiceController(shop.id, activeLang, {
        onStateChange: (next) => {
          setLiveState(next);
          if (next === 'listening' || next === 'idle' || next === 'error') {
            setToolActivity(null);
          }
          if (next === 'idle' || next === 'error') {
            setAudioLevel(0);
          }
        },
        onAudioLevel: (level) => {
          setAudioLevel(level);
        },
        onMicAudioConfirmed: () => {
          setMicAudioConfirmed(true);
        },
        onInputTranscript: (chunk) => {
          // If AI had finished a spoken turn and user started speaking again, finalize AI turn first
          if (liveAiBufRef.current.trim()) {
            commitTurnBuffer('assistant');
          }
          const sep =
            liveUserBufRef.current &&
            !liveUserBufRef.current.endsWith(' ') &&
            !chunk.startsWith(' ')
              ? ' '
              : '';
          liveUserBufRef.current = `${liveUserBufRef.current}${sep}${chunk}`;
          setLiveUserText(liveUserBufRef.current.trim());
        },
        onOutputTranscript: (chunk) => {
          // Finalize user turn once assistant starts replying
          if (liveUserBufRef.current.trim()) {
            commitTurnBuffer('user');
          }
          liveAiBufRef.current = `${liveAiBufRef.current}${chunk}`;
          setLiveAiText(liveAiBufRef.current.trim());
        },
        onTurnComplete: () => {
          commitTurnBuffer('user');
          commitTurnBuffer('assistant');
          setToolActivity(null);
        },
        onInterrupted: () => {
          commitTurnBuffer('assistant');
          setToolActivity(null);
        },
        onToolActivity: (toolName) => {
          setToolActivity(TOOL_LABELS[toolName] || 'Working on your request...');
        },
        onPendingAction: (command) => {
          // Always show explicit Confirm & Save card before writing to business ledger
          setParsed(command);
          const prompt =
            command.confirmationPrompt ||
            buildConfirmationPrompt(
              command.intent,
              command.items,
              command.customerName,
              command.amount,
              activeLang,
            );
          setAssistantMessage(prompt);
          setErrorText(null);
          setStage('confirming');
        },
        onSessionMeta: (meta) => {
          if (meta.model) setLiveSessionModel(meta.model);
        },
        onError: (message) => {
          setErrorText(message);
          setShowTextInput(true);
          setStage('error');
          if (liveControllerRef.current === controller) {
            liveControllerRef.current = null;
          }
        },
      });

      controller.setSpeakerMuted(!voiceOutputRef.current);
      liveControllerRef.current = controller;
      await controller.start();
    },
    [commitTurnBuffer, shop.id, shop.language, stopNoteRecorder],
  );

  // Auto-scroll live transcript conversation panel
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [conversationTurns, liveUserText, liveAiText]);

  // If language changes, seamlessly restart an active live session in the new language & refresh confirmation text
  useEffect(() => {
    if (prevLanguageRef.current === shop.language) return;
    prevLanguageRef.current = shop.language;

    stopSpeaking();

    if (liveControllerRef.current?.isRunning()) {
      stopLiveSession();
      void startLiveSession(shop.language);
    }

    setParsed((prev) => {
      if (!prev || prev.missingField) return prev;
      const updated = buildConfirmationPrompt(
        prev.intent,
        prev.items,
        prev.customerName,
        prev.amount,
        shop.language,
      );
      setAssistantMessage((curr) => (curr ? updated : curr));
      return { ...prev, confirmationPrompt: updated };
    });
  }, [shop.language, startLiveSession, stopLiveSession]);

  // Handle prefilled prompt from Shop tab (e.g., "Add product by voice")
  useEffect(() => {
    if (prefillPrompt) {
      setShowTextInput(true);
      setManualInput(prefillPrompt);
      onClearPrefillPrompt?.();
      setTimeout(() => textInputRef.current?.focus(), 60);
    }
  }, [prefillPrompt, onClearPrefillPrompt]);

  // Clean up all mic, audio contexts, recorder, and WebSocket resources on unmount
  useEffect(() => {
    return () => {
      liveControllerRef.current?.stop();
      liveControllerRef.current = null;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (noteStreamRef.current) {
        for (const t of noteStreamRef.current.getTracks()) {
          t.stop();
        }
        noteStreamRef.current = null;
      }
      stopSpeaking();
    };
  }, []);

  // Offline / non-live spoken fallback (never used when Gemini Live native audio is active)
  const sayOfflineFallback = useCallback(
    (text: string) => {
      if (!voiceOutputRef.current || liveControllerRef.current?.isRunning()) {
        return;
      }
      speakText(text, shop.language, true);
    },
    [shop.language],
  );

  const resetActionCard = useCallback(() => {
    setStage('idle');
    setParsed(null);
    setAssistantMessage(null);
    setAnswerDetails([]);
    setErrorText(null);
    setClarifyValue('');
    setClarifyExtraPrice('');
  }, []);

  const answerReadQuery = (cmd: ParsedCommand) => {
    if (cmd.intent === 'check_sales') {
      const todayFmt = formatRupees(summary.todaySalesTotal);
      const yestFmt = formatRupees(summary.yesterdaySalesTotal);
      const msg = copy.answers.todaySalesSummary(todayFmt, summary.todaySalesCount);
      const details = [
        copy.answers.todaySalesLine(todayFmt, summary.todaySalesCount),
        copy.answers.yesterdaySalesLine(yestFmt, summary.yesterdaySalesCount),
      ];
      setAssistantMessage(msg);
      setAnswerDetails(details);
      setStage('answering');
      sayOfflineFallback(msg);
      return;
    }

    if (cmd.intent === 'check_credit') {
      const owing = customers.filter((c) => c.balance > 0);
      if (cmd.customerName) {
        const match = customers.find(
          (c) => c.name.toLowerCase() === cmd.customerName?.toLowerCase(),
        );
        const msg = match
          ? copy.answers.customerCreditFound(match.name, formatRupees(match.balance))
          : copy.answers.customerCreditNone(cmd.customerName);
        setAssistantMessage(msg);
        setAnswerDetails(
          match
            ? [copy.answers.customerBalanceLine(match.name, formatRupees(match.balance))]
            : [],
        );
        setStage('answering');
        sayOfflineFallback(msg);
        return;
      }

      if (owing.length === 0) {
        setAssistantMessage(copy.answers.allCreditClear);
        setAnswerDetails([]);
        setStage('answering');
        sayOfflineFallback(copy.answers.allCreditClear);
        return;
      }

      const topList = owing
        .slice(0, 4)
        .map((c) => copy.answers.customerBalanceLine(c.name, formatRupees(c.balance)));
      const preview = owing
        .slice(0, 3)
        .map((c) => `${c.name} ${formatRupees(c.balance)}`)
        .join(', ');
      const msg = copy.answers.totalCreditSummary(
        formatRupees(summary.totalCreditOutstanding),
        owing.length,
        preview,
      );
      setAssistantMessage(msg);
      setAnswerDetails(topList);
      setStage('answering');
      sayOfflineFallback(msg);
      return;
    }

    if (cmd.intent === 'check_stock') {
      const matchedName = cmd.items[0]?.matchedProductName;
      if (matchedName) {
        const item = cmd.items[0];
        const qty = item.availableStock ?? 0;
        const msg = copy.answers.singleStockFound(matchedName, qty, item.unit);
        setAssistantMessage(msg);
        setAnswerDetails([`${matchedName}: ${qty} ${item.unit}`]);
        setStage('answering');
        sayOfflineFallback(msg);
        return;
      }
      const list = products.slice(0, 6).map((p) => `${p.name}: ${p.stockQty} ${p.unit}`);
      const msg = copy.answers.allStockSummary(products.length);
      setAssistantMessage(msg);
      setAnswerDetails(list);
      setStage('answering');
      sayOfflineFallback(msg);
    }
  };

  const processTranscript = async (spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean) {
      setErrorText(copy.errors.noSpeechDetected);
      setStage('error');
      return;
    }

    // If a Gemini Live session is active, send typed/transcribed text straight into the live conversation
    if (liveControllerRef.current?.isRunning()) {
      const sent = liveControllerRef.current.sendTextMessage(clean);
      if (sent) {
        setConversationTurns((prev) => [
          ...prev.slice(-15),
          { id: `u-${Date.now()}-${Math.random()}`, role: 'user', text: clean },
        ]);
        setTranscript(clean);
        setErrorText(null);
        return;
      }
    }

    setTranscript(clean);
    setErrorText(null);
    setAnswerDetails([]);
    setStage('processing');

    try {
      const result = await onParseTranscript(clean);
      setParsed(result);

      if (
        result.intent === 'check_sales' ||
        result.intent === 'check_credit' ||
        result.intent === 'check_stock'
      ) {
        answerReadQuery(result);
        return;
      }

      if (result.intent === 'unknown') {
        const msg = result.followUpQuestion || copy.errors.couldNotHear;
        setErrorText(msg);
        setStage('error');
        sayOfflineFallback(msg);
        return;
      }

      if (result.missingField) {
        const question = result.followUpQuestion || copy.errors.quantityUnclear;
        setAssistantMessage(question);
        setClarifyValue('');
        setClarifyExtraPrice('');
        setStage('clarifying');
        sayOfflineFallback(question);
        return;
      }

      const prompt =
        result.confirmationPrompt ||
        buildConfirmationPrompt(
          result.intent,
          result.items,
          result.customerName,
          result.amount,
          shop.language,
        );
      setAssistantMessage(prompt);
      setStage('confirming');
      sayOfflineFallback(prompt);
    } catch {
      setErrorText(copy.errors.couldNotHear);
      setStage('error');
      sayOfflineFallback(copy.errors.couldNotHear);
    }
  };

  const handleMainMicClick = () => {
    setErrorText(null);
    if (isLiveActive) {
      // Toggle mic mute during active conversation (user has dedicated End Conversation button to disconnect)
      const nextMuted = !micMuted;
      setMicMuted(nextMuted);
      liveControllerRef.current?.setMicMuted(nextMuted);
      return;
    }
    void startLiveSession();
  };

  const handleToggleMicMute = () => {
    if (!liveControllerRef.current?.isRunning()) return;
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    liveControllerRef.current.setMicMuted(nextMuted);
  };

  const handleRetryMic = () => {
    resetActionCard();
    stopLiveSession();
    void startLiveSession();
  };

  // Dedicated high-accuracy Voice Note recording -> gemini-3.5-transcribe
  const handleToggleVoiceNote = async () => {
    if (isRecordingNote) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (!isOnline) {
      setErrorText(
        'Audio transcription requires an internet connection. Please type your command below.',
      );
      setShowTextInput(true);
      setStage('error');
      return;
    }

    if (
      typeof window === 'undefined' ||
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorText(
        'Audio recording is not supported in this browser. Please type your command below.',
      );
      setShowTextInput(true);
      setStage('error');
      return;
    }

    // Never hold two microphone streams simultaneously
    if (liveControllerRef.current?.isRunning()) {
      stopLiveSession();
    }

    setErrorText(null);
    setShowTextInput(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      noteStreamRef.current = stream;
      noteChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          noteChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        setIsRecordingNote(false);
        const blob = new Blob(noteChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        noteChunksRef.current = [];
        if (noteStreamRef.current) {
          for (const t of noteStreamRef.current.getTracks()) {
            t.stop();
          }
          noteStreamRef.current = null;
        }
        mediaRecorderRef.current = null;

        if (blob.size < 200) {
          setErrorText(copy.errors.noSpeechDetected);
          setStage('error');
          return;
        }

        setIsTranscribingNote(true);
        try {
          const result = await transcribeBlobWithGemini(shop.id, blob, shop.language);
          if (!result.transcript) {
            setErrorText(copy.errors.noSpeechDetected);
            setStage('error');
          } else {
            setManualInput(result.transcript);
            await processTranscript(result.transcript);
          }
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Could not transcribe audio. Please try again or type instead.';
          setErrorText(msg);
          setStage('error');
        } finally {
          setIsTranscribingNote(false);
        }
      };

      recorder.start();
      setIsRecordingNote(true);
    } catch (err) {
      const classified = classifyLiveMediaError(err);
      setErrorText(classified.message);
      setStage('error');
      stopNoteRecorder();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const cmd = manualInput.trim();
    setManualInput('');
    void processTranscript(cmd);
  };

  const handleClarifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed) return;

    const normalizedAnswer = normalizeDigitsAndNumbers(clarifyValue.trim());

    if (parsed.missingField === 'product') {
      void processTranscript(`add new product ${clarifyValue.trim()}`);
      return;
    }

    if (parsed.missingField === 'unknown_product') {
      const unknownItem = parsed.items.find((i) => i.isUnknownProduct);
      const qty = Number(
        normalizedAnswer.match(/(\d+(?:\.\d+)?)/)?.[1] ?? unknownItem?.quantity ?? 10,
      );
      const price = Number(clarifyExtraPrice || unknownItem?.unitPrice || 0);
      const nextItems: ParsedLineItem[] = [
        {
          productName: unknownItem?.productName || clarifyValue.trim() || 'New Item',
          matchedProductId: null,
          matchedProductName: null,
          quantity: qty > 0 ? qty : 10,
          unit: unknownItem?.unit || 'packet',
          unitPrice: price > 0 ? price : null,
          isUnknownProduct: true,
          availableStock: null,
        },
      ];
      const nextParsed: ParsedCommand = {
        ...parsed,
        intent: 'add_product',
        items: nextItems,
        missingField: null,
        followUpQuestion: null,
        confirmationPrompt: buildConfirmationPrompt(
          'add_product',
          nextItems,
          null,
          null,
          shop.language,
        ),
      };
      setParsed(nextParsed);
      setAssistantMessage(nextParsed.confirmationPrompt);
      setStage('confirming');
      if (nextParsed.confirmationPrompt) sayOfflineFallback(nextParsed.confirmationPrompt);
      return;
    }

    if (parsed.missingField === 'quantity') {
      const qtyNum = Number(normalizedAnswer.match(/(\d+(?:\.\d+)?)/)?.[1]);
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        setErrorText(copy.errors.quantityUnclear);
        return;
      }
      const nextItems = parsed.items.map((it) =>
        it.quantity === null || it.quantity <= 0 ? { ...it, quantity: qtyNum } : it,
      );
      const stillMissingPrice =
        (parsed.intent === 'record_sale' || parsed.intent === 'add_product') &&
        nextItems.some((it) => it.unitPrice === null);

      if (stillMissingPrice) {
        const missingItem = nextItems.find((it) => it.unitPrice === null)!;
        const q = buildFollowUpQuestion('price', shop.language, {
          itemName: missingItem.matchedProductName ?? missingItem.productName,
          unit: missingItem.unit,
        });
        setParsed({
          ...parsed,
          items: nextItems,
          missingField: 'price',
          followUpQuestion: q,
        });
        setAssistantMessage(q);
        setClarifyValue('');
        sayOfflineFallback(q);
        return;
      }

      const confirmMsg = buildConfirmationPrompt(
        parsed.intent,
        nextItems,
        null,
        null,
        shop.language,
      );
      setParsed({
        ...parsed,
        items: nextItems,
        missingField: null,
        followUpQuestion: null,
        confirmationPrompt: confirmMsg,
      });
      setAssistantMessage(confirmMsg);
      setStage('confirming');
      sayOfflineFallback(confirmMsg);
      return;
    }

    if (parsed.missingField === 'price') {
      const priceNum = Number(normalizedAnswer.match(/(\d+(?:\.\d+)?)/)?.[1]);
      if (!Number.isFinite(priceNum) || priceNum <= 0) {
        setErrorText(copy.errors.priceUnclear);
        return;
      }
      const nextItems = parsed.items.map((it) =>
        it.unitPrice === null ? { ...it, unitPrice: priceNum } : it,
      );
      const confirmMsg = buildConfirmationPrompt(
        parsed.intent,
        nextItems,
        null,
        null,
        shop.language,
      );
      setParsed({
        ...parsed,
        items: nextItems,
        missingField: null,
        followUpQuestion: null,
        confirmationPrompt: confirmMsg,
      });
      setAssistantMessage(confirmMsg);
      setStage('confirming');
      sayOfflineFallback(confirmMsg);
      return;
    }

    if (parsed.missingField === 'customer_name') {
      const name = clarifyValue.trim();
      if (name.length < 2) return;
      if (!parsed.amount) {
        const q = buildFollowUpQuestion('amount', shop.language, { customerName: name });
        setParsed({
          ...parsed,
          customerName: name,
          missingField: 'amount',
          followUpQuestion: q,
        });
        setAssistantMessage(q);
        setClarifyValue('');
        sayOfflineFallback(q);
        return;
      }
      const confirmMsg = buildConfirmationPrompt(
        parsed.intent,
        [],
        name,
        parsed.amount,
        shop.language,
      );
      setParsed({
        ...parsed,
        customerName: name,
        missingField: null,
        confirmationPrompt: confirmMsg,
      });
      setAssistantMessage(confirmMsg);
      setStage('confirming');
      sayOfflineFallback(confirmMsg);
      return;
    }

    if (parsed.missingField === 'amount') {
      const amt = Number(normalizedAnswer.match(/(\d+(?:\.\d+)?)/)?.[1]);
      if (!Number.isFinite(amt) || amt <= 0) return;
      const confirmMsg = buildConfirmationPrompt(
        parsed.intent,
        [],
        parsed.customerName,
        amt,
        shop.language,
      );
      setParsed({
        ...parsed,
        amount: amt,
        missingField: null,
        confirmationPrompt: confirmMsg,
      });
      setAssistantMessage(confirmMsg);
      setStage('confirming');
      sayOfflineFallback(confirmMsg);
    }
  };

  const handleConfirmSave = async () => {
    if (!parsed || isSaving) return;
    setIsSaving(true);
    setErrorText(null);
    try {
      const res = await onConfirmCommand(parsed);
      setAssistantMessage(res.summaryText);
      setAnswerDetails([]);
      setStage('success');
      if (liveControllerRef.current?.isRunning()) {
        liveControllerRef.current.notifyActionConfirmed(res.summaryText);
      } else {
        sayOfflineFallback(res.spokenMessage);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : copy.errors.saveFailed;
      setErrorText(msg);
      setStage('error');
      sayOfflineFallback(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const updateEditItem = (index: number, patch: Partial<ParsedLineItem>) => {
    if (!parsed) return;
    const nextItems = parsed.items.map((it, idx) =>
      idx === index ? { ...it, ...patch } : it,
    );
    setParsed({
      ...parsed,
      items: nextItems,
      confirmationPrompt: buildConfirmationPrompt(
        parsed.intent,
        nextItems,
        parsed.customerName,
        parsed.amount,
        shop.language,
      ),
    });
  };

  // Clear 4-state live voice status strip: Ready · Listening · Thinking · Speaking
  const liveStepKey: 'ready' | 'listening' | 'thinking' | 'speaking' =
    liveState === 'speaking'
      ? 'speaking'
      : liveState === 'thinking' ||
          liveState === 'connecting' ||
          liveState === 'reconnecting' ||
          stage === 'processing' ||
          isTranscribingNote
        ? 'thinking'
        : liveState === 'listening' || isRecordingNote
          ? 'listening'
          : 'ready';

  const statusHeadline = (() => {
    if (isRecordingNote) return 'Recording voice note — tap again to transcribe';
    if (isTranscribingNote) return 'Transcribing with Gemini...';
    if (liveState === 'connecting') return 'Connecting to Gemini Live...';
    if (liveState === 'reconnecting') return 'Reconnecting to Gemini Live...';
    if (liveState === 'speaking') return 'Speaking — interrupt anytime by talking';
    if (liveState === 'thinking') return toolActivity || 'Thinking...';
    if (liveState === 'listening') {
      return micMuted ? 'Microphone muted — tap Unmute to talk' : 'Listening... Speak naturally';
    }
    if (stage === 'processing') return copy.micProcessing;
    if (stage === 'confirming') return copy.micConfirm;
    if (stage === 'success') return copy.micSuccess;
    return copy.micIdle;
  })();

  const shortcutPrompt = (kind: 'sales' | 'stock' | 'credit' | 'summary') => {
    if (kind === 'summary') {
      void processTranscript(copy.shortcutSamples.summaryQuery);
      return;
    }
    setShowTextInput(true);
    if (kind === 'sales') {
      setManualInput(copy.shortcutSamples.sales);
    } else if (kind === 'stock') {
      setManualInput(copy.shortcutSamples.stock);
    } else if (kind === 'credit') {
      setManualInput(copy.shortcutSamples.credit);
    }
    setTimeout(() => textInputRef.current?.focus(), 60);
  };

  const isCompactMic =
    stage === 'confirming' || stage === 'editing' || stage === 'clarifying';
  const hasConversation =
    conversationTurns.length > 0 || Boolean(liveUserText) || Boolean(liveAiText);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-12">
      {/* Offline or pending sync clarity banner */}
      {(!isOnline || pendingCount > 0) && (
        <div
          role="status"
          className="mb-5 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm font-medium text-[#78350F]"
        >
          <span>
            {!isOnline
              ? copy.errors.offlineSaved
              : copy.homeSummary.offlinePending(pendingCount)}
          </span>
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigateTab('records')}
              className="font-bold underline underline-offset-2 text-[#14532D] cursor-pointer"
            >
              {copy.viewRecordsBtn}
            </button>
          )}
        </div>
      )}

      {/* PROMINENT HOME SCREEN LANGUAGE SELECTOR BAR */}
      <section
        aria-label={copy.languageSelectorLabel}
        className="mb-5 rounded-2xl bg-white border border-[#E5DFD3] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Globe className="w-5 h-5 text-[#14532D] shrink-0" aria-hidden="true" />
          <label
            htmlFor="home-language-selector"
            className="text-sm sm:text-base font-bold text-[#1C1917] whitespace-nowrap"
          >
            {copy.languageSelectorLabel}:
          </label>
          <span className="text-xs sm:text-sm text-[#57534E] truncate hidden md:inline">
            Gemini Live Native Voice · {langOption.label}
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            id="home-language-selector"
            data-testid="home-language-selector"
            value={shop.language}
            onChange={(e) => void onChangeLanguage(e.target.value as LanguageCode)}
            className="w-full sm:w-auto min-h-[46px] px-3.5 rounded-xl border-2 border-[#14532D]/30 bg-[#FAF8F2] text-base font-bold text-[#14532D] focus:border-[#14532D] focus:bg-white cursor-pointer"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.displayLabel}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* LEFT / PRIMARY GEMINI LIVE VOICE STAGE (7 cols on desktop) */}
        <section
          aria-label="Gemini Live Voice Assistant"
          className="lg:col-span-7 bg-white rounded-3xl border border-[#E5DFD3] p-5 sm:p-6 flex flex-col items-center text-center"
        >
          {/* Shop owner label + Voice output toggle */}
          <div className="w-full flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-medium text-[#57534E] truncate text-left">
                {shop.isDemo ? copy.homeSummary.demoBanner : shop.ownerName}
              </span>
              {isLiveActive && (
                <span
                  data-testid="live-session-indicator"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#14532D] bg-[#ECFDF3] border border-[#BBF7D0] px-2 py-0.5 rounded-lg shrink-0"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>{micAudioConfirmed ? 'Live · Mic Active' : 'Live'}</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onToggleVoiceOutput();
              }}
              aria-label={
                voiceOutputEnabled
                  ? `${copy.voiceOn} — tap to mute`
                  : `${copy.voiceMuted} — tap to turn on`
              }
              className="min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[#57534E] hover:bg-[#FAF8F2] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {voiceOutputEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-[#14532D] shrink-0" aria-hidden="true" />
                  <span>{copy.voiceOn}</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-[#78716C] shrink-0" aria-hidden="true" />
                  <span>{copy.voiceMuted}</span>
                </>
              )}
            </button>
          </div>

          {/* 4-STATE LIVE CONVERSATION STRIP: Ready · Listening · Thinking · Speaking */}
          <div
            data-testid="voice-state-bar"
            aria-label="Voice assistant state"
            className="w-full max-w-xl grid grid-cols-4 gap-1 mb-3 p-1 rounded-xl bg-[#FAF8F2] border border-[#EEE8DC]"
          >
            {(
              [
                { key: 'ready', label: copy.states.ready },
                { key: 'listening', label: copy.states.listening },
                { key: 'thinking', label: 'Thinking' },
                { key: 'speaking', label: 'Speaking' },
              ] as const
            ).map(({ key, label }) => {
              const active = liveStepKey === key;
              return (
                <div
                  key={key}
                  data-state-key={key}
                  data-active={active ? 'true' : 'false'}
                  className={`py-1.5 px-1.5 rounded-lg text-xs font-bold text-center leading-tight transition-colors ${
                    active
                      ? key === 'listening'
                        ? 'bg-[#D97706] text-white'
                        : key === 'speaking'
                          ? 'bg-[#15803D] text-white'
                          : 'bg-[#14532D] text-white'
                      : 'text-[#78716C]'
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>

          <h1
            className={`font-bold text-[#1C1917] leading-snug max-w-lg ${
              isCompactMic ? 'text-xl sm:text-2xl mt-0' : 'text-2xl sm:text-3xl mt-1'
            }`}
          >
            {copy.homeGreeting}
          </h1>

          {/* GIANT CENTRAL GEMINI LIVE MICROPHONE BUTTON */}
          <div
            className={`relative flex items-center justify-center transition-all ${
              isCompactMic ? 'my-2' : 'mt-4 mb-2'
            }`}
          >
            {(liveState === 'listening' && !micMuted) || liveState === 'speaking' ? (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full animate-mic-ripple pointer-events-none ${
                    liveState === 'speaking' ? 'bg-[#14532D]/25' : 'bg-[#D97706]/25'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full animate-mic-ripple-delayed pointer-events-none ${
                    liveState === 'speaking' ? 'bg-[#15803D]/20' : 'bg-[#14532D]/20'
                  }`}
                />
              </>
            ) : null}

            <button
              type="button"
              onClick={handleMainMicClick}
              aria-label={
                isLiveActive
                  ? micMuted
                    ? 'Unmute microphone'
                    : 'Mute microphone'
                  : copy.startSpeaking
              }
              data-testid="main-mic-button"
              className={`relative z-10 rounded-full flex items-center justify-center shadow-lg transition-all active:scale-95 cursor-pointer ${
                isCompactMic
                  ? 'w-16 h-16 sm:w-20 sm:h-20'
                  : 'w-36 h-36 sm:w-40 sm:h-40'
              } ${
                liveState === 'connecting' || liveState === 'reconnecting'
                  ? 'bg-[#14532D] text-white ring-8 ring-[#FEF3C7]'
                  : liveState === 'listening' && !micMuted
                    ? 'bg-[#D97706] text-white ring-8 ring-[#FEF3C7]'
                    : liveState === 'listening' && micMuted
                      ? 'bg-[#78716C] text-white ring-8 ring-[#E5DFD3]'
                      : liveState === 'speaking'
                        ? 'bg-[#15803D] text-white ring-8 ring-[#DCFCE7]'
                        : stage === 'success'
                          ? 'bg-[#15803D] text-white ring-8 ring-[#DCFCE7]'
                          : 'bg-[#14532D] text-white hover:bg-[#166534] ring-8 ring-[#ECFDF3]'
              }`}
            >
              {liveState === 'connecting' || liveState === 'reconnecting' ? (
                <Loader2
                  className={
                    isCompactMic
                      ? 'w-8 h-8 animate-spin'
                      : 'w-14 h-14 animate-spin'
                  }
                  aria-hidden="true"
                />
              ) : isLiveActive && micMuted ? (
                <MicOff
                  className={isCompactMic ? 'w-8 h-8' : 'w-14 h-14'}
                  aria-hidden="true"
                />
              ) : liveState === 'speaking' ? (
                <Volume2
                  className={isCompactMic ? 'w-8 h-8' : 'w-14 h-14'}
                  aria-hidden="true"
                />
              ) : stage === 'success' && !isLiveActive ? (
                <Check className="w-14 h-14 stroke-[2.5]" aria-hidden="true" />
              ) : (
                <Mic
                  className={
                    isCompactMic
                      ? 'w-8 h-8 stroke-[2]'
                      : 'w-16 h-16 stroke-[2]'
                  }
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          {/* REAL-TIME RMS-DRIVEN AUDIO WAVEFORM */}
          <div className="w-full flex justify-center mb-2">
            <AudioWaveform level={audioLevel} state={liveState} muted={micMuted} />
          </div>

          {/* Clear state caption */}
          <p
            role="status"
            aria-live="polite"
            data-testid="mic-status-label"
            className={`text-lg sm:text-xl font-bold ${
              liveState === 'listening' && !micMuted
                ? 'text-[#B45309]'
                : liveState === 'speaking' || stage === 'success'
                  ? 'text-[#15803D]'
                  : 'text-[#14532D]'
            }`}
          >
            {statusHeadline}
          </p>

          {/* ACTIVE LIVE SESSION CONTROLS: Mute Mic · End Conversation */}
          {isLiveActive && (
            <div
              data-testid="live-session-controls"
              className="mt-4 flex flex-wrap items-center justify-center gap-2.5"
            >
              <button
                type="button"
                onClick={handleToggleMicMute}
                data-testid="mute-mic-btn"
                className={`min-h-[46px] px-4 rounded-xl font-bold text-sm sm:text-base flex items-center gap-2 border transition-colors cursor-pointer ${
                  micMuted
                    ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F]'
                    : 'bg-[#FAF8F2] border-[#D6CFC2] text-[#1C1917] hover:bg-[#F3EFE4]'
                }`}
              >
                {micMuted ? (
                  <>
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    <span>Unmute Mic</span>
                  </>
                ) : (
                  <>
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                    <span>Mute Mic</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={stopLiveSession}
                data-testid="end-conversation-btn"
                className="min-h-[46px] px-5 rounded-xl bg-[#991B1B] text-white font-bold text-sm sm:text-base flex items-center gap-2 hover:bg-[#7F1D1D] transition-colors cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" aria-hidden="true" />
                <span>End Conversation</span>
              </button>
            </div>
          )}

          {/* LIVE REAL-TIME CONVERSATION TRANSCRIPT & AI RESPONSE DISPLAY */}
          {hasConversation && (
            <div
              data-testid="live-conversation-feed"
              className="mt-4 w-full max-w-xl rounded-2xl bg-[#FAF8F2] border border-[#E5DFD3] p-4 text-left"
            >
              <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[#E5DFD3]">
                <span className="text-xs font-bold text-[#14532D] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Live Conversation · {liveSessionModel}</span>
                </span>
                {!isLiveActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setConversationTurns([]);
                      setLiveUserText('');
                      setLiveAiText('');
                    }}
                    className="text-xs font-semibold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {conversationTurns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`rounded-xl px-3.5 py-2.5 text-sm sm:text-base leading-relaxed ${
                      turn.role === 'user'
                        ? 'bg-white border border-[#E5DFD3] text-[#1C1917] ml-6'
                        : 'bg-[#ECFDF3] border border-[#BBF7D0] text-[#14532D] mr-6 font-medium'
                    }`}
                  >
                    <span className="block text-[11px] font-bold opacity-70 mb-0.5">
                      {turn.role === 'user' ? 'You' : 'AwaazSaathi'}
                    </span>
                    {turn.text}
                  </div>
                ))}

                {liveUserText && (
                  <div className="rounded-xl px-3.5 py-2.5 text-sm sm:text-base bg-white border border-[#D97706]/40 text-[#1C1917] ml-6">
                    <span className="block text-[11px] font-bold text-[#B45309] mb-0.5">
                      You (live)
                    </span>
                    {liveUserText}
                  </div>
                )}

                {liveAiText && (
                  <div className="rounded-xl px-3.5 py-2.5 text-sm sm:text-base bg-[#ECFDF3] border border-[#14532D]/30 text-[#14532D] mr-6 font-medium">
                    <span className="block text-[11px] font-bold text-[#14532D] mb-0.5">
                      AwaazSaathi (speaking)
                    </span>
                    {liveAiText}
                  </div>
                )}

                <div ref={transcriptEndRef} />
              </div>
            </div>
          )}

          {/* SINGLE RECOGNIZED SPEECH CARD (when not in multi-turn live conversation) */}
          {!hasConversation && transcript && stage !== 'idle' && (
            <div
              data-testid="recognized-speech"
              className="mt-4 w-full max-w-xl rounded-2xl bg-[#FAF8F2] border border-[#E5DFD3] px-4 py-3 text-left"
            >
              <span className="text-xs font-semibold text-[#57534E] block mb-0.5">
                {copy.youSaidLabel}
              </span>
              <p className="text-lg font-medium text-[#1C1917]">“{transcript}”</p>
            </div>
          )}

          {/* CONFIRMATION CARD — Enormous SAVE / CHANGE buttons */}
          {stage === 'confirming' && parsed && (
            <div
              data-testid="confirmation-card"
              className="mt-5 w-full max-w-xl rounded-2xl bg-[#ECFDF3] border-2 border-[#14532D] p-5 text-left"
            >
              <p className="text-xl font-bold text-[#1C1917] leading-snug">
                {assistantMessage}
              </p>

              {parsed.items.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[#BBF7D0] space-y-1.5 text-base">
                  {parsed.items.map((it, idx) => (
                    <div
                      key={`${it.productName}-${idx}`}
                      className="flex justify-between gap-3"
                    >
                      <span className="font-semibold text-[#1C1917]">
                        {it.matchedProductName ?? it.productName} · {it.quantity}{' '}
                        {it.unit}
                      </span>
                      <span className="font-bold text-[#14532D] tabular-nums">
                        {it.unitPrice != null && it.quantity != null
                          ? formatRupees(it.unitPrice * it.quantity)
                          : copy.homeSummary.noPrice}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {parsed.customerName && parsed.amount != null && (
                <div className="mt-3 pt-3 border-t border-[#BBF7D0] flex justify-between gap-3 text-base">
                  <span className="font-semibold text-[#1C1917]">
                    {parsed.customerName} (
                    {parsed.intent === 'record_payment'
                      ? copy.homeSummary.paymentLabel
                      : copy.homeSummary.creditLabel}
                    )
                  </span>
                  <span className="font-bold text-[#14532D] tabular-nums">
                    {formatRupees(parsed.amount)}
                  </span>
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleConfirmSave}
                  data-testid="confirm-save-btn"
                  className="min-h-[60px] px-5 rounded-2xl bg-[#14532D] text-white text-lg font-extrabold tracking-wide hover:bg-[#166534] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <span>{isSaving ? copy.savingLabel : copy.confirmYes}</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setStage('editing')}
                  data-testid="confirm-edit-btn"
                  className="min-h-[60px] px-5 rounded-2xl bg-white text-[#1C1917] border-2 border-[#D6CFC2] text-lg font-bold hover:bg-[#FAF8F2] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <X className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <span>{copy.confirmNo}</span>
                </button>
              </div>
            </div>
          )}

          {/* INLINE CORRECTION / EDIT CARD */}
          {stage === 'editing' && parsed && (
            <div className="mt-5 w-full max-w-xl rounded-2xl bg-[#FAF8F2] border-2 border-[#D97706] p-5 text-left space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#1C1917]">
                  {copy.editRecordTitle}
                </h2>
                <button
                  type="button"
                  onClick={resetActionCard}
                  className="min-h-[44px] px-3 text-sm font-semibold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
              </div>

              {parsed.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      {copy.itemLabel}
                    </label>
                    <input
                      type="text"
                      value={it.matchedProductName ?? it.productName}
                      onChange={(e) =>
                        updateEditItem(idx, {
                          productName: e.target.value,
                          matchedProductName: e.target.value,
                        })
                      }
                      className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6CFC2] bg-white text-base font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      {copy.quantityLabel} ({it.unit})
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={it.quantity ?? ''}
                      onChange={(e) =>
                        updateEditItem(idx, { quantity: Number(e.target.value) || 0 })
                      }
                      className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6CFC2] bg-white text-base font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      {copy.priceLabel} (₹/{it.unit})
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={it.unitPrice ?? ''}
                      onChange={(e) =>
                        updateEditItem(idx, {
                          unitPrice:
                            e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6CFC2] bg-white text-base font-bold tabular-nums"
                    />
                  </div>
                </div>
              ))}

              {(parsed.intent === 'record_credit' ||
                parsed.intent === 'record_payment') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      {copy.customerLabel}
                    </label>
                    <input
                      type="text"
                      value={parsed.customerName ?? ''}
                      onChange={(e) =>
                        setParsed({ ...parsed, customerName: e.target.value })
                      }
                      className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6CFC2] bg-white text-base font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      {copy.rupeesLabel}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={parsed.amount ?? ''}
                      onChange={(e) =>
                        setParsed({ ...parsed, amount: Number(e.target.value) || 0 })
                      }
                      className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6CFC2] bg-white text-base font-bold tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const updatedPrompt = buildConfirmationPrompt(
                      parsed.intent,
                      parsed.items,
                      parsed.customerName,
                      parsed.amount,
                      shop.language,
                    );
                    setParsed({ ...parsed, confirmationPrompt: updatedPrompt });
                    setAssistantMessage(updatedPrompt);
                    setStage('confirming');
                  }}
                  className="flex-1 min-h-[52px] px-5 rounded-xl bg-[#14532D] text-white font-bold text-base hover:bg-[#166534] cursor-pointer"
                >
                  {copy.viewConfirmBtn}
                </button>
                <button
                  type="button"
                  onClick={handleRetryMic}
                  className="min-h-[52px] px-4 rounded-xl border border-[#D6CFC2] bg-white text-[#1C1917] font-semibold text-base hover:bg-[#F3EFE4] cursor-pointer"
                >
                  {copy.speakAgainBtn}
                </button>
              </div>
            </div>
          )}

          {/* FOLLOW-UP CLARIFICATION CARD */}
          {stage === 'clarifying' && parsed && (
            <form
              onSubmit={handleClarifySubmit}
              className="mt-5 w-full max-w-xl rounded-2xl bg-[#FEF3C7] border border-[#F59E0B] p-5 text-left space-y-3"
            >
              <p className="text-lg font-bold text-[#1C1917]">{assistantMessage}</p>

              {parsed.missingField === 'unknown_product' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="clarify-stock-qty"
                      className="block text-xs font-semibold text-[#78350F] mb-1"
                    >
                      {copy.homeSummary.addStockQtyLabel}
                    </label>
                    <input
                      id="clarify-stock-qty"
                      type="number"
                      min="1"
                      required
                      value={clarifyValue}
                      onChange={(e) => setClarifyValue(e.target.value)}
                      placeholder="20"
                      className="w-full min-h-[50px] px-4 rounded-xl bg-white border border-[#D97706]/50 text-lg font-semibold"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="clarify-stock-price"
                      className="block text-xs font-semibold text-[#78350F] mb-1"
                    >
                      {copy.homeSummary.unitPriceLabel}
                    </label>
                    <input
                      id="clarify-stock-price"
                      type="number"
                      min="1"
                      required
                      value={clarifyExtraPrice}
                      onChange={(e) => setClarifyExtraPrice(e.target.value)}
                      placeholder="50"
                      className="w-full min-h-[50px] px-4 rounded-xl bg-white border border-[#D97706]/50 text-lg font-semibold"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="clarify-answer" className="sr-only">
                    {copy.continueBtn}
                  </label>
                  <input
                    id="clarify-answer"
                    type={
                      parsed.missingField === 'quantity' ||
                      parsed.missingField === 'price' ||
                      parsed.missingField === 'amount'
                        ? 'number'
                        : 'text'
                    }
                    step="any"
                    required
                    value={clarifyValue}
                    onChange={(e) => setClarifyValue(e.target.value)}
                    placeholder={
                      parsed.missingField === 'price'
                        ? copy.homeSummary.pricePlaceholder
                        : parsed.missingField === 'quantity'
                          ? copy.homeSummary.qtyPlaceholder
                          : parsed.missingField === 'product'
                            ? copy.homeSummary.productPlaceholder
                            : copy.homeSummary.genericAnswerPlaceholder
                    }
                    className="w-full min-h-[52px] px-4 rounded-xl bg-white border border-[#D97706]/50 text-lg font-medium"
                  />
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="submit"
                  className="flex-1 min-h-[52px] px-5 rounded-xl bg-[#14532D] text-white font-bold text-base hover:bg-[#166534] cursor-pointer"
                >
                  {copy.continueBtn}
                </button>
                <button
                  type="button"
                  onClick={resetActionCard}
                  className="min-h-[52px] px-4 rounded-xl bg-white border border-[#D6CFC2] text-[#57534E] font-semibold cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
              </div>
            </form>
          )}

          {/* INSTANT ANSWER / SUCCESS CARD */}
          {(stage === 'answering' || stage === 'success') && assistantMessage && (
            <div
              data-testid="assistant-response-card"
              className="mt-5 w-full max-w-xl rounded-2xl bg-[#ECFDF3] border border-[#86EFAC] p-5 text-left"
            >
              <p className="text-xl font-bold text-[#14532D] leading-snug">
                {assistantMessage}
              </p>
              {answerDetails.length > 0 && (
                <ul className="mt-3 space-y-1.5 text-base text-[#1C1917] font-medium">
                  {answerDetails.map((line, i) => (
                    <li key={i} className="tabular-nums">
                      {line}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={resetActionCard}
                  className="min-h-[44px] px-4 rounded-xl bg-[#14532D] text-white text-sm font-bold hover:bg-[#166534] cursor-pointer"
                >
                  {copy.newVoiceBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('records')}
                  className="min-h-[44px] px-4 rounded-xl bg-white border border-[#BBF7D0] text-[#14532D] text-sm font-bold hover:bg-[#F0FDF4] cursor-pointer"
                >
                  {copy.viewRecordsBtn}
                </button>
              </div>
            </div>
          )}

          {/* FRIENDLY ERROR CARD WITH CLEAR RETRY BUTTON */}
          {stage === 'error' && errorText && (
            <div
              role="alert"
              data-testid="voice-error-card"
              className="mt-5 w-full max-w-xl rounded-2xl bg-[#FEF3C7] border border-[#F59E0B] p-4 text-left flex items-start gap-3"
            >
              <AlertCircle
                className="w-6 h-6 text-[#B45309] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex-1">
                <p className="text-base font-semibold text-[#78350F]">{errorText}</p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    data-testid="retry-mic-btn"
                    onClick={handleRetryMic}
                    className="min-h-[44px] px-4 rounded-xl bg-[#14532D] text-white text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#166534] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.retryBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTextInput(true);
                      setTimeout(() => textInputRef.current?.focus(), 60);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-white border border-[#D6CFC2] text-[#1C1917] text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#FAF8F2] cursor-pointer"
                  >
                    <Keyboard className="w-4 h-4" aria-hidden="true" />
                    <span>{copy.typeInsteadLabel}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* THREE SUGGESTED VOICE COMMANDS */}
          {!isCompactMic && (
            <div className="mt-4 w-full max-w-xl">
              <p className="text-sm font-medium text-[#57534E] mb-2.5">
                {copy.trySayingLabel}
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-2">
                {copy.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void processTranscript(suggestion)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF8F2] border border-[#E5DFD3] text-sm sm:text-base font-semibold text-[#1C1917] hover:border-[#14532D] hover:bg-[#ECFDF3] active:scale-[0.98] transition-all cursor-pointer"
                  >
                    “{suggestion}”
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VOICE NOTE TRANSCRIPTION (gemini-3.5-transcribe) + TYPE INSTEAD FALLBACK */}
          <div className="mt-4 w-full max-w-xl pt-4 border-t border-[#EEE8DC]">
            {!showTextInput ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowTextInput(true);
                    setTimeout(() => textInputRef.current?.focus(), 60);
                  }}
                  data-testid="open-type-instead-btn"
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#57534E] hover:text-[#14532D] hover:bg-[#FAF8F2] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Keyboard className="w-4 h-4" aria-hidden="true" />
                  <span>{copy.typeInsteadLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleVoiceNote()}
                  disabled={isTranscribingNote}
                  data-testid="voice-note-transcribe-btn"
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    isRecordingNote
                      ? 'bg-[#D97706] text-white'
                      : 'text-[#14532D] bg-[#ECFDF3] hover:bg-[#DCFCE7]'
                  }`}
                >
                  {isRecordingNote ? (
                    <>
                      <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>Stop & Transcribe</span>
                    </>
                  ) : isTranscribingNote ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Transcribing...</span>
                    </>
                  ) : (
                    <>
                      <AudioLines className="w-4 h-4" aria-hidden="true" />
                      <span>Record & Transcribe</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <form onSubmit={handleManualSubmit} className="flex flex-wrap sm:flex-nowrap gap-2">
                <label htmlFor="voice-text-fallback" className="sr-only">
                  {copy.typeInsteadLabel}
                </label>
                <input
                  ref={textInputRef}
                  id="voice-text-fallback"
                  data-testid="voice-text-fallback"
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder={copy.typePlaceholder}
                  className="flex-1 min-w-[180px] min-h-[50px] px-4 rounded-xl border border-[#D6CFC2] bg-[#FAF8F2] text-base text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white focus:border-[#14532D]"
                />
                <button
                  type="button"
                  onClick={() => void handleToggleVoiceNote()}
                  disabled={isTranscribingNote}
                  aria-label={isRecordingNote ? 'Stop recording voice note' : 'Record voice note to transcribe'}
                  title="Record & transcribe with Gemini"
                  data-testid="voice-note-transcribe-btn"
                  className={`min-h-[50px] px-3.5 rounded-xl font-bold text-sm flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                    isRecordingNote
                      ? 'bg-[#D97706] text-white'
                      : 'bg-[#FEF3C7] text-[#78350F] hover:bg-[#FDE68A]'
                  }`}
                >
                  {isRecordingNote ? (
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  ) : isTranscribingNote ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <AudioLines className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="submit"
                  aria-label={copy.sendBtn}
                  data-testid="voice-text-send"
                  className="min-h-[50px] px-5 rounded-xl bg-[#14532D] text-white font-bold text-base hover:bg-[#166534] flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{copy.sendBtn}</span>
                </button>
              </form>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: FOUR LARGE ACTION SHORTCUTS + TODAY'S LIVE SNAPSHOT (5 cols on desktop) */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => shortcutPrompt('sales')}
              className="min-h-[112px] p-5 rounded-3xl bg-white border border-[#E5DFD3] hover:border-[#14532D] text-left flex flex-col justify-between transition-all active:scale-[0.98] cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#ECFDF3] text-[#14532D] flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="mt-3">
                <span className="block text-xl font-bold text-[#1C1917]">
                  {copy.shortcuts.sales}
                </span>
                <span className="block text-sm text-[#57534E]">
                  {copy.shortcuts.salesSub}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => shortcutPrompt('stock')}
              className="min-h-[112px] p-5 rounded-3xl bg-white border border-[#E5DFD3] hover:border-[#14532D] text-left flex flex-col justify-between transition-all active:scale-[0.98] cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center">
                <PackagePlus className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="mt-3">
                <span className="block text-xl font-bold text-[#1C1917]">
                  {copy.shortcuts.stock}
                </span>
                <span className="block text-sm text-[#57534E]">
                  {copy.shortcuts.stockSub}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => shortcutPrompt('credit')}
              className="min-h-[112px] p-5 rounded-3xl bg-white border border-[#E5DFD3] hover:border-[#14532D] text-left flex flex-col justify-between transition-all active:scale-[0.98] cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#FFF7ED] text-[#C2410C] flex items-center justify-center">
                <BookOpen className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="mt-3">
                <span className="block text-xl font-bold text-[#1C1917]">
                  {copy.shortcuts.credit}
                </span>
                <span className="block text-sm text-[#57534E]">
                  {copy.shortcuts.creditSub}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => shortcutPrompt('summary')}
              className="min-h-[112px] p-5 rounded-3xl bg-white border border-[#E5DFD3] hover:border-[#14532D] text-left flex flex-col justify-between transition-all active:scale-[0.98] cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#ECFDF3] text-[#14532D] flex items-center justify-center">
                <IndianRupee className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="mt-3">
                <span className="block text-xl font-bold text-[#1C1917]">
                  {copy.shortcuts.summary}
                </span>
                <span className="block text-sm text-[#57534E]">
                  {copy.shortcuts.summarySub}
                </span>
              </div>
            </button>
          </div>

          {/* Today's Live Database Summary Card */}
          <div className="rounded-3xl bg-[#14532D] text-[#FAF8F2] p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-bold">{copy.homeSummary.title}</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('records')}
                className="text-sm font-semibold text-[#FDE68A] hover:underline cursor-pointer"
              >
                {copy.homeSummary.viewAll}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-sm text-[#DCFCE7] block">
                  {copy.homeSummary.todaySales}
                </span>
                <span
                  data-testid="today-sales-total"
                  className="text-3xl font-extrabold tabular-nums mt-0.5 block"
                >
                  {formatRupees(summary.todaySalesTotal)}
                </span>
                <span className="text-xs text-[#BBF7D0] mt-1 block">
                  {copy.homeSummary.salesSavedCount(summary.todaySalesCount)}
                </span>
              </div>

              <div className="border-l border-white/20 pl-4">
                <span className="text-sm text-[#FEF3C7] block">
                  {copy.homeSummary.totalCredit}
                </span>
                <span
                  data-testid="total-credit-outstanding"
                  className="text-3xl font-extrabold tabular-nums text-[#FDE68A] mt-0.5 block"
                >
                  {formatRupees(summary.totalCreditOutstanding)}
                </span>
                <span className="text-xs text-[#FEF3C7]/90 mt-1 block">
                  {copy.homeSummary.customersCount(summary.creditCustomerCount)}
                </span>
              </div>
            </div>

            {/* Quick stock glance for top 4 products */}
            <div className="mt-5 pt-4 border-t border-white/15">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#DCFCE7]">
                  {copy.homeSummary.shopStock}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('shop')}
                  className="text-xs font-semibold text-[#FDE68A] hover:underline cursor-pointer"
                >
                  {copy.homeSummary.allStock(products.length)}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {products.slice(0, 4).map((p) => (
                  <div
                    key={p.id}
                    data-testid={`home-stock-${p.name.toLowerCase().replace(/\s+/g, '-')}`}
                    className="flex items-center justify-between bg-white/10 rounded-xl px-3 py-2"
                  >
                    <span className="truncate pr-2 font-medium">{p.name}</span>
                    <span className="font-bold tabular-nums shrink-0 text-[#FDE68A]">
                      {p.stockQty} {p.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
