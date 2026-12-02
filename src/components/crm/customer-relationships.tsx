"use client";

import { useState } from "react";
import { Mail, Phone, Plus, Tag, Trash2, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type CustomerContact = {
  id: string;
  name: string;
  relationship?: string;
  phone?: string;
  email?: string;
  notes?: string;
};

type CustomerRelationshipsProps = {
  contacts: CustomerContact[];
  tags: string[];
  onAddContact: (contact: Omit<CustomerContact, "id">) => Promise<void>;
  onDeleteContact: (contact: CustomerContact) => Promise<void>;
  onAddTag: (tag: string) => Promise<void>;
  onRemoveTag: (tag: string) => Promise<void>;
};

const RELATIONSHIPS = ["Yetkili", "Eş", "Çocuk", "Ortak", "Muhasebe", "Aile", "Diğer"];

export function CustomerRelationships({
  contacts,
  tags,
  onAddContact,
  onDeleteContact,
  onAddTag,
  onRemoveTag,
}: CustomerRelationshipsProps) {
  const [tag, setTag] = useState("");
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("Yetkili");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function addTag() {
    const value = tag.trim();
    if (!value || tags.some((item) => item.toLocaleLowerCase("tr-TR") === value.toLocaleLowerCase("tr-TR"))) return;
    await onAddTag(value);
    setTag("");
  }

  async function addContact(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onAddContact({
        name: name.trim(),
        relationship,
        phone: phone.trim(),
        email: email.trim(),
        notes: notes.trim(),
      });
      setName("");
      setRelationship("Yetkili");
      setPhone("");
      setEmail("");
      setNotes("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-semibold text-foreground">Müşteri Etiketleri</h3>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">VIP, riskli, sadık müşteri veya takip gruplarını tanımlayın.</p>

          <div className="mt-4 flex gap-2">
            <Input
              value={tag}
              onChange={(event) => setTag(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void addTag();
                }
              }}
              placeholder="Yeni etiket"
            />
            <Button type="button" variant="outline" onClick={() => void addTag()} aria-label="Etiket ekle">
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {tags.length === 0 ? (
              <span className="text-sm text-muted-foreground">Henüz etiket yok.</span>
            ) : (
              tags.map((item) => (
                <Badge key={item} variant="outline" className="gap-1.5 py-1 pl-2.5 pr-1.5">
                  {item}
                  <button
                    type="button"
                    onClick={() => void onRemoveTag(item)}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={`${item} etiketini kaldır`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">Bağlı Kişi Ekle</h3>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Aile üyesi, şirket yetkilisi veya muhasebe sorumlusu ekleyin.</p>

            <form onSubmit={addContact} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ad soyad" required />
                <Select value={relationship} onValueChange={(value) => value && setRelationship(value)}>
                  <SelectTrigger><SelectValue placeholder="Bağlantı türü" /></SelectTrigger>
                  <SelectContent>
                    {RELATIONSHIPS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Telefon" />
                <Input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="E-posta" />
              </div>
              <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Görevi veya ilişki hakkında kısa not" rows={2} />
              <div className="flex justify-end">
                <Button type="submit" disabled={saving}>{saving ? "Ekleniyor…" : "Bağlı Kişiyi Ekle"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-5">
              <Users className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">Bağlı Kişiler ({contacts.length})</h3>
            </div>
            {contacts.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">Henüz bağlı kişi eklenmemiş.</div>
            ) : (
              <div className="divide-y divide-border">
                {contacts.map((contact) => (
                  <div key={contact.id} className="flex items-start justify-between gap-3 p-4 sm:px-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">{contact.name}</span>
                        <Badge variant="outline">{contact.relationship || "Diğer"}</Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {contact.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{contact.phone}</span>}
                        {contact.email && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{contact.email}</span>}
                      </div>
                      {contact.notes && <p className="mt-2 text-sm text-muted-foreground">{contact.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteContact(contact)}
                      className="shrink-0 text-muted-foreground hover:text-rose-600"
                      aria-label={`${contact.name} kişisini kaldır`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
