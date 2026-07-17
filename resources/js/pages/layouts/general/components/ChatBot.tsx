import { usePage } from '@inertiajs/react';
import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, User, Loader2, Minus, MapPin, Package, Tag, ClipboardList, LayoutGrid } from 'lucide-react';
import axios from 'axios';

const QUICK_ACTIONS = [
    { label: 'Check Delivery', icon: MapPin, text: 'Do you deliver to my area?' },
    { label: 'Find Products', icon: Package, text: 'What products do you sell?' },
    { label: 'Current Deals', icon: Tag, text: 'What deals or offers are available?' },
    { label: 'My Orders', icon: ClipboardList, text: 'What is the status of my order?' },
    { label: 'Categories', icon: LayoutGrid, text: 'What product categories do you have?' },
];

interface Message {
    role: 'user' | 'assistant';
    content: string;
}

export default function ChatBot() {
    const { settings } = usePage().props as unknown as { settings: Record<string, string> };

    const enabled = settings?.chatbot_enabled === '1';
    const botName = settings?.chatbot_name || 'Assistant';
    const placeholder = settings?.chatbot_placeholder || 'Ask me anything…';
    const accentBg = settings?.chatbot_bg_color || '';
    const accentText = settings?.chatbot_text_color || '';
    const accentStyle = {
        ...(accentBg && { backgroundColor: accentBg }),
        ...(accentText && { color: accentText }),
    };
    const accentBgStyle = accentBg ? { backgroundColor: accentBg } : {};
    const accentTextStyle = accentText ? { color: accentText } : {};

    const [open, setOpen] = useState(false);
    const [input, setInput] = useState('');
    const [history, setHistory] = useState<Message[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const endRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Greet on first open
    useEffect(() => {
        if (!enabled) return;
        if (open && history.length === 0) {
            setHistory([{
                role: 'assistant',
                content: `Hi! I'm ${botName}. How can I help you today?`,
            }]);
        }
        if (open) {
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [open, enabled]);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [history, loading]);

    if (!enabled) return null;

    const send = async (override?: string) => {
        const text = (override ?? input).trim();
        if (!text || loading) return;

        const userMsg: Message = { role: 'user', content: text };
        const newHistory = [...history, userMsg];
        setHistory(newHistory);
        setInput('');
        setLoading(true);
        setError('');

        try {
            const res = await axios.post('/chatbot/message', {
                message: text,
                // send prior conversation (exclude the greeting to save tokens)
                history: newHistory.slice(1, -1).map((m) => ({ role: m.role, content: m.content })),
            });

            setHistory((prev) => [
                ...prev,
                { role: 'assistant', content: res.data.reply ?? 'Sorry, I could not respond.' },
            ]);
        } catch {
            setError('Failed to get a response. Please try again.');
            setHistory((prev) => prev.slice(0, -1)); // remove optimistic user msg
            if (!override) setInput(text);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
        }
    };

    return (
        <>
            {/* Chat Window */}
            {open && (
                <div
                    className="fixed bottom-24 right-4 z-990 w-87.5 max-w-[calc(100vw-2rem)] flex flex-col rounded-2xl shadow-2xl border border-border bg-background overflow-hidden"
                    style={{ maxHeight: '75vh' }}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between px-4 py-3 bg-primary text-primary-foreground shrink-0" style={accentStyle}>
                        <div className="flex items-center gap-2">
                            <div className="bg-primary-foreground/20 rounded-full p-1">
                                <Bot className="w-4 h-4" />
                            </div>
                            <div>
                                <p className="font-semibold text-sm leading-none">{botName}</p>
                                <p className="text-xs text-primary-foreground/70 mt-0.5">AI powered</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="p-1.5 rounded-full hover:bg-primary-foreground/20 transition"
                                aria-label="Minimise chat"
                            >
                                <Minus className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => { setOpen(false); setHistory([]); }}
                                className="p-1.5 rounded-full hover:bg-primary-foreground/20 transition"
                                aria-label="Close chat"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-muted/20" style={{ minHeight: '240px', maxHeight: '50vh' }}>
                        {history.map((msg, i) => (
                            <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {msg.role === 'assistant' && (
                                    <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0 mt-0.5" style={accentBgStyle}>
                                        <Bot className="w-3.5 h-3.5 text-primary-foreground" style={accentTextStyle} />
                                    </div>
                                )}
                                <div
                                    className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${msg.role === 'user'
                                        ? 'bg-primary text-primary-foreground rounded-br-sm'
                                        : 'bg-card border border-border text-foreground rounded-bl-sm'
                                        }`}
                                    style={msg.role === 'user' ? accentStyle : {}}
                                >
                                    {msg.content}
                                </div>
                                {msg.role === 'user' && (
                                    <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                                        <User className="w-3.5 h-3.5 text-muted-foreground" />
                                    </div>
                                )}
                            </div>
                        ))}

                        {/* Quick actions — shown only after the opening greeting */}
                        {history.length === 1 && !loading && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {QUICK_ACTIONS.map((action) => (
                                    <button
                                        key={action.label}
                                        type="button"
                                        onClick={() => send(action.text)}
                                        className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full border border-border bg-card text-foreground hover:bg-muted transition shrink-0"
                                    >
                                        <action.icon className="w-3 h-3 text-primary" />
                                        {action.label}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Typing indicator */}
                        {loading && (
                            <div className="flex gap-2 justify-start">
                                <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0 mt-0.5" style={accentBgStyle}>
                                    <Bot className="w-3.5 h-3.5 text-primary-foreground" style={accentTextStyle} />
                                </div>
                                <div className="bg-card border border-border px-3 py-2 rounded-2xl rounded-bl-sm">
                                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                                </div>
                            </div>
                        )}

                        {error && (
                            <p className="text-xs text-destructive text-center px-2">{error}</p>
                        )}

                        <div ref={endRef} />
                    </div>

                    {/* Input */}
                    <div className="shrink-0 border-t border-border bg-background px-3 py-2">
                        <div className="flex items-center gap-2 bg-muted rounded-xl px-3 py-1.5">
                            <input
                                ref={inputRef}
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={placeholder}
                                disabled={loading}
                                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none disabled:opacity-50"
                            />
                            <button
                                type="button"
                                onClick={() => send()}
                                disabled={loading || !input.trim()}
                                className="text-primary hover:text-primary/80 transition disabled:opacity-40 shrink-0"
                                aria-label="Send"
                            >
                                <Send className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-[10px] text-muted-foreground text-center mt-1">AI can make mistakes · press Enter to send</p>
                    </div>
                </div>
            )}

            {/* FAB */}
            {(() => {
                const fabSizeMap = {
                    small: { btn: 'w-10 h-10', icon: 'w-5 h-5' },
                    medium: { btn: 'w-14 h-14', icon: 'w-7 h-7' },
                    large: { btn: 'w-20 h-20', icon: 'w-9 h-9' },
                };
                const sz = fabSizeMap[(settings?.fab_size as keyof typeof fabSizeMap) ?? 'medium'] ?? fabSizeMap.medium;
                return (
                    <button
                        type="button"
                        onClick={() => setOpen((o) => !o)}
                        className={`fixed bottom-5 right-4 z-991 ${sz.btn} rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:scale-110 active:scale-95 transition-transform`}
                        style={accentStyle}
                        aria-label="Open chat"
                    >
                        {open ? <X className={sz.icon} /> : <MessageCircle className={sz.icon} />}
                    </button>
                );
            })()}
        </>
    );
}
