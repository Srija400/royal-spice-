
import { useEffect, useState } from 'react';
import {
  MessageCircle,
  X,
  RotateCcw
} from 'lucide-react';

import { api } from '../utils/api';

export default function LiveChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState('');

  // Load options from database
  const loadOptions = async () => {
    try {
      setLoadingOptions(true);
      setError('');

      const response = await api('/chat/options');

      if (response?.success) {
        setOptions(response.options || []);
      } else {
        setError('Unable to load chat options.');
      }
    } catch (err) {
      console.error('Chat options error:', err);
      setError('Unable to connect to Royal Spice. Please try again.');
    } finally {
      setLoadingOptions(false);
    }
  };

  useEffect(() => {
    if (isOpen && options.length === 0) {
      loadOptions();
    }
  }, [isOpen]);

  // Open chat
  const openChat = () => {
    setIsOpen(true);

    if (messages.length === 0) {
      setMessages([
        {
          type: 'bot',
          text: 'Welcome to Royal Spice! How can we help you today?'
        }
      ]);
    }
  };

  // Customer selects an option
  const selectOption = async (option) => {
    if (loading || finished) return;

    setLoading(true);
    setError('');

    setMessages((prev) => [
      ...prev,
      {
        type: 'user',
        text: option.option_label
      }
    ]);

    try {
      const response = await api('/chat/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          option_id: option.id,
          customer_message: ''
        })
      });

      if (!response?.success) {
        throw new Error(
          response?.message || 'Unable to save enquiry'
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          type: 'bot',
          text: option.reply_text
        },
        {
          type: 'bot',
          text: 'Royal Spice will contact you soon.'
        }
      ]);

      setFinished(true);

    } catch (err) {
      console.error('Chat enquiry error:', err);

      setMessages((prev) => [
        ...prev,
        {
          type: 'bot',
          text: 'Sorry, something went wrong. Please try again.'
        }
      ]);

      setError(
        err.message || 'Unable to submit your enquiry.'
      );

    } finally {
      setLoading(false);
    }
  };

  // Restart chat
  const restartChat = () => {
    setMessages([
      {
        type: 'bot',
        text: 'Welcome to Royal Spice! How can we help you today?'
      }
    ]);

    setFinished(false);
    setError('');
  };

  return (
    <>
      {/* FLOATING CHAT BUTTON */}

      {!isOpen && (
        <button
          type="button"
          onClick={openChat}
          aria-label="Open Live Chat"
          className="fixed bottom-6 right-6 z-[100] flex items-center gap-3 rounded-full bg-[#D4A017] px-5 py-4 font-bold text-[#111827] shadow-2xl transition-all duration-300 hover:scale-105 hover:bg-[#F0C34E]"
        >
          <MessageCircle size={23} />
          <span>Live Chat</span>
        </button>
      )}

      {/* CHAT WINDOW */}

      {isOpen && (
        <div className="fixed bottom-5 right-4 z-[100] flex h-[min(540px,80vh)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-gray-300 bg-white text-gray-900 shadow-2xl sm:right-6">

          {/* HEADER */}

          <div className="flex items-center justify-between bg-[#101827] px-5 py-4">
            <div>
              <h3 className="text-lg font-bold text-[#F0C34E]">
                Royal Spice
              </h3>

              <p className="text-xs text-gray-200">
                Customer Support
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
              className="rounded-full p-2 text-white transition hover:bg-white/10"
            >
              <X size={21} />
            </button>
          </div>

          {/* MESSAGE AREA */}

          <div className="flex-1 space-y-4 overflow-y-auto bg-[#F8FAFC] p-4">

            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.type === 'user'
                    ? 'justify-end'
                    : 'justify-start'
                }`}
              >
                <div
                  className={
                    message.type === 'user'
                      ? 'max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-[#101827] px-4 py-3 text-sm leading-relaxed text-white'
                      : 'max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-4 py-3 text-sm leading-relaxed text-[#1F2937] shadow-sm'
                  }
                >
                  {message.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-xl bg-white px-4 py-3 text-sm text-gray-700 shadow-sm">
                  Sending your enquiry...
                </div>
              </div>
            )}

            {error && (
              <p className="text-center text-xs text-red-600">
                {error}
              </p>
            )}

          </div>

          {/* OPTIONS AREA */}

          <div className="border-t border-gray-200 bg-white p-4">

            {!finished && (
              <>
                <p className="mb-3 text-sm font-bold text-[#111827]">
                  {options[0]?.question || 'Choose an option'}
                </p>

                {loadingOptions ? (
                  <p className="text-sm text-gray-600">
                    Loading options...
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">

                    {options.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        disabled={loading}
                        onClick={() => selectOption(option)}
                        className="rounded-xl border border-[#D4A017] bg-white px-3 py-3 text-left text-xs font-semibold text-[#111827] transition hover:bg-[#FFF7DB] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {option.option_label}
                      </button>
                    ))}

                  </div>
                )}

                {!loadingOptions && options.length === 0 && (
                  <button
                    type="button"
                    onClick={loadOptions}
                    className="mt-2 text-sm font-semibold text-blue-700 underline"
                  >
                    Try again
                  </button>
                )}
              </>
            )}

            {/* FINISHED CHAT */}

            {finished && (
              <button
                type="button"
                onClick={restartChat}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#101827] px-4 py-3 text-sm font-semibold text-[#F0C34E] transition hover:bg-[#263449]"
              >
                <RotateCcw size={16} />
                Start New Chat
              </button>
            )}

            <p className="mt-3 text-center text-[10px] text-gray-500">
              Royal Spice • We're happy to help!
            </p>

          </div>
        </div>
      )}
    </>
  );
}
