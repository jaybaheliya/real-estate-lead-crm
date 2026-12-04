"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Download,
  Eye,
  FileText,
  FolderLock,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import type { DocumentCategory, LeadDocument } from "@/types/database";

const BUCKET = "lead-documents";

function formatFileSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentVault({
  leadId,
  initialDocuments,
}: {
  leadId: string;
  initialDocuments: LeadDocument[];
}) {
  const router = useRouter();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [docs, setDocs] = React.useState<LeadDocument[]>(initialDocuments);
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<DocumentCategory>("KYC");
  const [uploading, setUploading] = React.useState(false);
  const [previewDoc, setPreviewDoc] = React.useState<{
    doc: LeadDocument;
    url: string;
  } | null>(null);

  React.useEffect(() => {
    setDocs(initialDocuments);
  }, [initialDocuments]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${leadId}/${Date.now()}-${safeName}`;

      const { error: uploadErr } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, { upsert: false });

      if (uploadErr) {
        toast.error(`Storage upload failed: ${uploadErr.message}`);
        return;
      }

      const { data: row, error: dbErr } = await supabase
        .from("lead_documents")
        .insert({
          lead_id: leadId,
          title: title.trim() || file.name,
          category,
          file_path: filePath,
          file_name: file.name,
          mime_type: file.type || null,
          file_size: file.size,
          uploaded_by: user?.email || "CRM User",
        })
        .select("*")
        .single();

      if (dbErr) {
        toast.error(dbErr.message);
        return;
      }

      setDocs((prev) => [row as LeadDocument, ...prev]);
      setTitle("");
      if (fileRef.current) fileRef.current.value = "";
      toast.success("Document uploaded to vault");
      router.refresh();
    } finally {
      setUploading(false);
    }
  }

  async function getSignedUrl(filePath: string) {
    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(filePath, 300);
    if (error || !data?.signedUrl) {
      toast.error(error?.message || "Could not generate file link");
      return null;
    }
    return data.signedUrl;
  }

  async function handlePreview(doc: LeadDocument) {
    const url = await getSignedUrl(doc.file_path);
    if (!url) return;
    if (
      doc.mime_type?.startsWith("image/") ||
      doc.mime_type === "application/pdf"
    ) {
      setPreviewDoc({ doc, url });
    } else {
      window.open(url, "_blank", "noreferrer");
    }
  }

  async function handleDownload(doc: LeadDocument) {
    const url = await getSignedUrl(doc.file_path);
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.file_name;
    a.target = "_blank";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  async function handleDelete(doc: LeadDocument) {
    const supabase = createClient();
    await supabase.storage.from(BUCKET).remove([doc.file_path]);
    const { error } = await supabase
      .from("lead_documents")
      .delete()
      .eq("id", doc.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    toast.success("Document removed");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FolderLock className="h-4 w-4 text-indigo-600" />
          Document Vault ({docs.length})
        </CardTitle>
        <CardDescription>
          Private KYC, booking receipts, and sale agreements (Supabase Storage).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-2 rounded-xl border bg-muted/20 p-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label className="text-xs">Document Title</Label>
            <Input
              placeholder="e.g., PAN Card / Token Receipt"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Category</Label>
            <Select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as DocumentCategory)
              }
              className="h-8 text-xs"
            >
              <option value="KYC">KYC (PAN / Aadhaar)</option>
              <option value="Receipt">Payment Receipt</option>
              <option value="Agreement">Sale Agreement</option>
              <option value="Other">Other</option>
            </Select>
          </div>
          <div className="flex items-end">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
              onChange={handleUpload}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              className="h-8 w-full"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Upload File
            </Button>
          </div>
        </div>

        {docs.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No documents uploaded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col gap-2 rounded-xl border p-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">{doc.title}</p>
                      <Badge variant="secondary" className="text-[10px]">
                        {doc.category}
                      </Badge>
                    </div>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {doc.file_name} • {formatFileSize(doc.file_size)} •{" "}
                      {format(new Date(doc.created_at), "dd MMM yyyy")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => handlePreview(doc)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => handleDownload(doc)}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(doc)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog
        open={previewDoc !== null}
        onOpenChange={(o) => {
          if (!o) setPreviewDoc(null);
        }}
      >
        <DialogContent
          onClose={() => setPreviewDoc(null)}
          className="max-w-3xl"
        >
          <DialogHeader>
            <DialogTitle>{previewDoc?.doc.title}</DialogTitle>
          </DialogHeader>
          {previewDoc && (
            <div className="mt-2 max-h-[70vh] overflow-auto rounded-lg border bg-muted/20 p-2">
              {previewDoc.doc.mime_type?.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewDoc.url}
                  alt={previewDoc.doc.title}
                  className="mx-auto max-h-[65vh] rounded object-contain"
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.doc.title}
                  className="h-[65vh] w-full rounded"
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
