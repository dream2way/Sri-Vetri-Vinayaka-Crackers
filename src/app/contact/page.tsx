"use client";

import React, { useState } from "react";
import { MapPin, Phone, Mail, Clock, MessageCircle, Send, CheckCircle2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatWhatsappNumber } from "@/lib/utils";

function generateContactEnquiryId(): string {
  return `SVV-ENQ-${Math.floor(2050 + Math.random() * 900)}`;
}

export default function ContactPage() {
  const { showroom, addEnquiry, showToast, trackWhatsappClick } = useStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentId, setSentId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || submitting) return;
    setSubmitting(true);
    const id = generateContactEnquiryId();
    const res = await addEnquiry({
      id,
      date: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      customerName: name.trim() || "Website Visitor",
      phone: phone.trim(),
      city: "Website Contact",
      channel: "Web Form",
      status: "New",
      itemsSummary: subject.trim() || "General Showroom Enquiry",
      itemNames: [subject.trim() || "General Showroom Enquiry"],
      notes: message.trim(),
    });
    setSubmitting(false);
    if (!res.ok) return;
    const savedId = res.enquiry?.id ?? id;
    setSentId(savedId);
    showToast(`Message ${savedId} sent to showroom desk!`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#1F1D1B]">Contact Our Showroom</h1>
        <p className="text-sm text-[#5C554E] mt-1">
          Reach our Sivakasi dispatch desk for bulk pricing, showroom pickup, or order assistance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-[#EEDCC9] p-6 space-y-4">
            <h2 className="font-extrabold text-lg text-[#1F1D1B]">{showroom.brandName}</h2>
            <ul className="space-y-3 text-sm text-[#5C554E]">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#C8430A] shrink-0 mt-1" />
                <span>{showroom.address}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#C8430A] shrink-0" />
                <span className="font-bold text-[#1F1D1B]">{showroom.phone}</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#C8430A] shrink-0" />
                <span>{showroom.email}</span>
              </li>
              <li className="flex items-center gap-3">
                <Clock className="w-4 h-4 text-[#C8430A] shrink-0" />
                <span>{showroom.hours}</span>
              </li>
            </ul>

            <a
              href={`https://wa.me/${formatWhatsappNumber(showroom.whatsappNumber, "919876543210")}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={trackWhatsappClick}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-xs py-3"
            >
              <MessageCircle className="w-4 h-4" /> Chat on WhatsApp Desk
            </a>
          </div>

          <div className="rounded-3xl bg-[#FDF4EA] border border-[#EEDCC9] p-6 text-center space-y-2">
            <MapPin className="w-8 h-8 text-[#C8430A] mx-auto" />
            <p className="font-bold text-sm text-[#1F1D1B]">{showroom.shortName}</p>
            <p className="text-xs text-[#5C554E]">{showroom.address}</p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-8">
          <h2 className="font-extrabold text-lg text-[#1F1D1B] mb-4">Send Us a Message</h2>
          {sentId ? (
            <div className="rounded-2xl bg-[#DCFCE7] border border-[#BBF7D0] p-6 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#15803D] mx-auto" />
              <p className="font-bold text-[#15803D]">Message Received! ({sentId})</p>
              <p className="text-xs text-[#166534]">
                Our Sivakasi counter staff has logged your enquiry and will call or WhatsApp you
                shortly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-bold mb-1">Your Name</label>
                  <input
                    id="contact-name"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Karthik Subramanian"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-bold mb-1">Phone / WhatsApp</label>
                  <input
                    id="contact-phone"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="contact-subject" className="block text-xs font-bold mb-1">Subject</label>
                <input
                  id="contact-subject"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Corporate Diwali Gift Box Pricing"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-message" className="block text-xs font-bold mb-1">Message</label>
                <textarea
                  id="contact-message"
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your delivery city, preferred dates, or order ID..."
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-sm px-6 py-3 cursor-pointer"
              >
                <Send className="w-4 h-4" /> {submitting ? "Sending..." : "Send Message"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
