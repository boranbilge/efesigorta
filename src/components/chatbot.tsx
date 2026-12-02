"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MessageSquarePlus, X, Send, Bot, User } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { BRAND } from "@/config/brand";

export function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", content: `Merhaba! Ben ${BRAND.name} yapay zeka asistanınız. Size nasıl yardımcı olabilirim?` }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async () => {
    if (!input.trim()) return;
    
    setMessages(prev => [...prev, { role: "user", content: input }]);
    const currentInput = input;
    setInput("");
    
    setIsLoading(true);
    try {
      const { sendMessageToAI } = await import("@/lib/firebase/vertex");
      const answer = await sendMessageToAI(currentInput);
      setMessages(prev => [...prev, { role: "assistant", content: answer }]);
    } catch (error: any) {
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: `Mümkün olmadı: ${error.message}` 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <Button 
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-[84px] md:bottom-6 right-4 md:right-6 h-14 w-14 rounded-full shadow-2xl bg-slate-800 hover:bg-slate-900 border border-slate-700 transition-all z-50 ${isOpen ? "scale-0 opacity-0" : "scale-100 opacity-100"}`}
        size="icon"
      >
        <Bot className="h-6 w-6 text-white" />
      </Button>

      {/* Chatbot Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-6 right-6 w-[350px] shadow-2xl rounded-2xl bg-white border border-slate-200 z-50 flex flex-col overflow-hidden"
            style={{ height: '500px', maxHeight: 'calc(100vh - 48px)' }}
          >
            {/* Header */}
            <div className="bg-slate-800 p-4 flex justify-between items-center text-white">
              <div className="flex items-center gap-2">
                <div className="bg-white/10 p-1.5 rounded-full">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{BRAND.name} Asistan</h3>
                  <p className="text-[10px] text-slate-300">Yapay Zeka Destekli</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-slate-700 rounded-full" onClick={() => setIsOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Chat Area */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-2 max-w-[85%] ${msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}>
                  <div className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center ${msg.role === "user" ? "bg-slate-100" : "bg-white border shadow-sm"}`}>
                    {msg.role === "user" ? <User className="h-4 w-4 text-slate-700" /> : <img src="/icon.svg" alt="AI" className="h-5 w-5 opacity-80 fallback-bot" onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden') }} /> }
                    <Bot className="h-4 w-4 text-slate-700 hidden" />
                  </div>
                  <div className={`p-3 rounded-2xl text-sm shadow-sm ${msg.role === "user" ? "bg-slate-800 text-white rounded-tr-none" : "bg-white text-slate-700 rounded-tl-none border"}`}>
                    {msg.content}
                  </div>
                </div>
              ))}
            </div>

            {/* Input Area */}
            <div className="p-3 bg-white border-t flex gap-2 items-center">
              <Input 
                className="flex-1 rounded-full border-slate-200 bg-slate-50 focus-visible:ring-slate-400" 
                placeholder="Bir soru sorun..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !isLoading && handleSend()}
                disabled={isLoading}
              />
              <Button onClick={handleSend} disabled={isLoading} size="icon" className="rounded-full bg-slate-800 hover:bg-slate-900 h-10 w-10 shrink-0 shadow-sm">
                {isLoading ? <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
