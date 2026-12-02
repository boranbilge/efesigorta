"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { addAuditLog, addSystemUser } from "@/lib/firebase/firestore";
import { ASSIGNABLE_ROLES, describeRoleAccess } from "@/lib/permissions";
import { createSystemUserAuth } from "@/lib/firebase/auth-admin";
import { useAuth } from "@/lib/auth-context";

export function AddUserDialog() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState("Personel");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    try {
      // 1. Create auth user in secondary isolated instance
      const authResult = await createSystemUserAuth(email, password);
      const uid = authResult.uid;

      // 2. Add to firestore collection
      await addSystemUser({
        uid, // Link firestore doc to Firebase Auth UID
        name,
        email,
        role,
        status: "Aktif",
      });
      await addAuditLog({
        action: "Kullanıcı oluşturuldu",
        entityType: "system_users",
        entityId: uid,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Sistem",
        details: `${name} kullanıcısı ${role} rolüyle eklendi.`,
      });

      toast.success("Kullanıcı oluşturuldu!", {
        description: `${name} (${email}) sisteme eklendi. Bu bilgilerle giriş yapabilir.`,
        duration: 5000,
      });
      setOpen(false);
    } catch (error: any) {
      console.error("User Creation Error:", error);
      let errorMsg = "Kullanıcı oluşturulurken bir hata oluştu.";
      const code = error?.code || "";
      if (code.includes("email-already-in-use")) {
        errorMsg = "Bu e-posta adresi zaten kullanımda.";
      } else if (code.includes("weak-password")) {
        errorMsg = "Şifre en az 6 karakter olmalıdır.";
      } else if (code.includes("invalid-email")) {
        errorMsg = "Geçersiz e-posta adresi.";
      }
      toast.error(errorMsg, { description: error?.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="mt-4" variant="outline">
            <Plus className="mr-2 h-4 w-4" /> Yeni Kullanıcı Ekle
          </Button>
        }
      />
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Yeni Personel Ekle</DialogTitle>
          <DialogDescription>
            Sisteme yeni bir kullanıcı ekleyerek rol ataması yapın.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="name">Ad Soyad</Label>
            <Input id="name" name="name" required placeholder="Ali Yılmaz" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">E-posta</Label>
            <Input id="email" type="email" name="email" required placeholder="ali@acente.com" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Giriş Şifresi</Label>
            <Input id="password" type="text" name="password" required placeholder="En az 6 karakter..." minLength={6} />
            <p className="text-[10px] text-muted-foreground mt-1">Bu şifreyi personel ile paylaşacaksınız.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Kullanıcı Rolü</Label>
            <Select value={role} onValueChange={(v) => v && setRole(v as string)}>
              <SelectTrigger id="role" className="bg-white">
                <SelectValue placeholder="Rol Seçin" />
              </SelectTrigger>
              <SelectContent>
                {ASSIGNABLE_ROLES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {role && (
              <p className="text-[11px] text-muted-foreground">
                <span className="font-medium text-stone-600">Erişim:</span> {describeRoleAccess(role)}
              </p>
            )}
          </div>

          <div className="flex justify-end pt-4">
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Kaydediliyor...
                </>
              ) : (
                "Kullanıcıyı Kaydet"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
