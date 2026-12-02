import { collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, query, where, orderBy, Timestamp } from "firebase/firestore";
import { db, isConfigured } from "../config";

export interface Customer {
  id?: string;
  name: string;
  type: "Bireysel" | "Kurumsal";
  tcVkn: string;
  phone: string;
  email: string;
  status: "Aktif" | "Pasif";
  segment: string;
  address?: string;
  policyCount?: number;
  createdAt?: Timestamp;
}

const CUSTOMERS_COLLECTION = "customers";

export const CustomerService = {
  // Get all customers
  async getAll(): Promise<Customer[]> {
    if (!isConfigured || !db) return [];
    
    try {
      const q = query(collection(db, CUSTOMERS_COLLECTION), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer));
    } catch (error) {
      console.error("Error fetching customers:", error);
      return [];
    }
  },

  // Add new customer
  async add(data: Omit<Customer, "id" | "createdAt">): Promise<string | null> {
    if (!isConfigured || !db) return null;

    try {
      const docRef = await addDoc(collection(db, CUSTOMERS_COLLECTION), {
        ...data,
        policyCount: 0,
        createdAt: Timestamp.now()
      });
      return docRef.id;
    } catch (error) {
      console.error("Error adding customer:", error);
      return null;
    }
  },

  // Search by TC or Name
  async search(searchTerm: string): Promise<Customer[]> {
     if (!isConfigured || !db) return [];
     // Note: Firestore doesn't have native "LIKE" text search without a 3rd party (Algolia/Meili).
     // Simple == queries or frontend matching is standard for basic panels unless complex.
     // For Efe Sigorta, we will pull all active and do client-side filtering or exact matching.
     return this.getAll();
  }
};
