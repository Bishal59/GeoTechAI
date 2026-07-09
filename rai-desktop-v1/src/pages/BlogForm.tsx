import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import FetchClient from "@/api/utils/FetchClient";
import { blogApi } from "@/api/endpoints/blogApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, ImagePlus, Loader2, Trash2 } from "lucide-react";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

const apiClient = FetchClient.create();

type BlogImageEntry = {
  id: string;
  preview: string;
  file?: File;
  existing?: boolean;
};

function BlogDescriptionEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value || "<p></p>",
    editorProps: {
      attributes: {
        class:
          "min-h-[180px] rounded-b-lg bg-background px-4 py-3 text-sm text-white outline-none prose prose-sm max-w-none dark:prose-invert",
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (current !== value && value) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  const toolbarButtonClass =
    "inline-flex h-9 w-9 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-gray-600 hover:text-white transition-all";

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 overflow-hidden shadow-inner">
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 bg-zinc-950/50 p-3">
        <button
          type="button"
          className={toolbarButtonClass}
          onClick={() => editor?.chain().focus().toggleBold().run()}
          disabled={!editor}
          title="Bold"
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          className={toolbarButtonClass}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          disabled={!editor}
          title="Italic"
        >
          <em>I</em>
        </button>
        <button
          type="button"
          className={toolbarButtonClass}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          disabled={!editor}
          title="Bullet list"
        >
          •
        </button>
        <button
          type="button"
          className={toolbarButtonClass}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          disabled={!editor}
          title="Numbered list"
        >
          1.
        </button>
      </div>
      <div className="relative">
        <EditorContent editor={editor} />
        {!editor?.getText().trim() && (
          <p className="pointer-events-none absolute left-4 top-4 text-sm text-zinc-500">
            Write the blog description here...
          </p>
        )}
      </div>
    </div>
  );
}

export default function BlogForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<BlogImageEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isEditMode = Boolean(id);

  useEffect(() => {
    if (!isEditMode) return;

    const fetchBlog = async () => {
      setLoading(true);
      try {
        const blog = await blogApi.getBlogById(id!);
        setTitle(blog.title || "");
        setTagsInput(
          (blog.tags || [])
            .map((tag) => (typeof tag === "string" ? tag : tag.title))
            .join(", "),
        );
        setDescription(blog.description || "");
        const rawImages = blog.images || [];
        setImages(
          rawImages.map((image: any, index: number) => {
            if (typeof image === "string") {
              return {
                id: `existing-${index}-${image}`,
                preview: image,
                existing: true,
              } as BlogImageEntry;
            }
            const imageId = image?.id ?? `idx-${index}`;
            return {
              id: `existing-${index}-${imageId}`,
              preview: image?.url || "",
              existing: true,
            } as BlogImageEntry;
          }),
        );
        rawImages.forEach(async (image: any, index: number) => {
          if (!image || typeof image === "string") return;
          const imageId = image?.id;
          const mediaPath =
            image?.url || (imageId ? `/blog/media/${imageId}` : null);
          if (!mediaPath) return;
          try {
            const blob = await apiClient.getBlob(mediaPath);
            if (blob && blob.size > 0) {
              const reader = new FileReader();
              reader.onloadend = () => {
                setImages((current) =>
                  current.map((img) =>
                    img.id === `existing-${index}-${imageId}` ?
                      { ...img, preview: reader.result as string }
                    : img,
                  ),
                );
              };
              reader.readAsDataURL(blob);
            }
          } catch (err) {
            console.error("Failed to fetch blog image blob:", err);
            // fallback: ensure preview uses provided url if available
            setImages((current) =>
              current.map((img) =>
                img.id === `existing-${index}-${imageId}` ?
                  { ...img, preview: image?.url || img.preview }
                : img,
              ),
            );
          }
        });
      } catch (err: any) {
        console.error("Failed to load blog:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchBlog();
  }, [id, isEditMode]);

  const tagList = tagsInput
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  const handleImagesChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const uploads = await Promise.all(
      files.map(
        (file, index) =>
          new Promise<BlogImageEntry>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === "string") {
                resolve({
                  id: `new-${Date.now()}-${index}-${file.name}`,
                  preview: reader.result,
                  file,
                  existing: false,
                });
              } else {
                reject(new Error("Could not read image file."));
              }
            };
            reader.onerror = () => reject(new Error("Image upload failed."));
            reader.readAsDataURL(file);
          }),
      ),
    );

    setImages((current) => [...current, ...uploads]);
  };

  const removeImage = (id: string) => {
    setImages((current) => current.filter((image) => image.id !== id));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) {
      toast({
        title: "Validation Error",
        description: "Title cannot be empty.",
        type: "error",
      });
      return;
    }
    if (!description.trim() || description === "<p></p>") {
      toast({
        title: "Validation Error",
        description: "Please add a blog description.",
        type: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("title", title.trim());
      form.append("description", description);
      tagList.forEach((tag) => form.append("tags[]", tag));
      images
        .filter((image) => image.file)
        .forEach((image) => form.append("images[]", image.file!));

      if (isEditMode) {
        await apiClient.patch(`/blog/${id!}`, form);
        toast({
          title: "Blog Updated",
          description: "Blog post updated successfully.",
          type: "success",
        });
      } else {
        await apiClient.post("/blog", form);
        toast({
          title: "Blog Created",
          description: "Blog post created successfully.",
          type: "success",
        });
      }
      navigate("/blog");
    } catch (err: any) {
      console.error("Failed to save blog:", err);
      toast({
        title: "Save Failed",
        description: err?.message || "Something went wrong.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto p-6 bg-zinc-950 text-white">
      <div className="container mx-auto space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              {isEditMode ? "Edit Blog Post" : "Create Blog Post"}
            </h1>
            <p className="mt-2 text-sm text-zinc-400 max-w-2xl">
              {isEditMode ?
                "Update the blog content, tags, and image gallery."
              : "Create a new blog post with rich description and multiple images."
              }
            </p>
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <Button
              variant="outline"
              className="gap-2 border-zinc-800 text-white hover:bg-zinc-900"
              onClick={() => navigate("/blog")}
            >
              <ArrowLeft className="h-4 w-4" />
              Back to List
            </Button>
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 shadow-xl shadow-black/20">
          <form onSubmit={handleSubmit} className="space-y-6">
            {loading ?
              <div className="flex items-center justify-center py-16 text-zinc-400">
                <Loader2 className="mr-3 h-5 w-5 animate-spin" />
                Loading blog entry...
              </div>
            : <>
                <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                  <div>
                    <Label htmlFor="blog-title">Title</Label>
                    <Input
                      id="blog-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="My First Blog"
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="blog-tags">Tags</Label>
                    <Input
                      id="blog-tags"
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      placeholder="news, release"
                      className="mt-2"
                    />
                    <p className="mt-2 text-xs text-zinc-500">
                      Separate tags with commas.
                    </p>
                  </div>
                </div>

                <div>
                  <Label>Description</Label>
                  <div className="mt-3">
                    <BlogDescriptionEditor
                      value={description}
                      onChange={setDescription}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="blog-images">Images</Label>
                  <div className="mt-3 space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-zinc-400">
                        Upload one or more blog images for the gallery.
                      </p>
                      <label
                        htmlFor="blog-images"
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white transition hover:border-blue-500 hover:text-blue-200"
                      >
                        <ImagePlus className="h-4 w-4" />
                        Select Images
                      </label>
                    </div>
                    <input
                      id="blog-images"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImagesChange}
                      className="sr-only"
                    />
                    {images.length > 0 ?
                      <div className="grid gap-3 sm:grid-cols-2">
                        {images.map((image, index) => (
                          <div
                            key={image.id}
                            className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
                          >
                            <img
                              src={image.preview}
                              alt={`Blog upload ${index + 1}`}
                              className="h-36 w-full object-cover"
                            />
                            <div className="absolute right-2 top-2">
                              <ConfirmDialog
                                title="Remove image"
                                description="Are you sure you want to remove this image from the gallery?"
                                confirmLabel="Remove"
                                cancelLabel="Cancel"
                                onConfirm={() => removeImage(image.id)}
                                trigger={
                                  <button
                                    type="button"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-red-500"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                }
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    : <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/50 p-6 text-center text-zinc-500">
                        No images uploaded yet.
                      </div>
                    }
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate("/blog")}
                    className="text-white border-zinc-700 hover:bg-zinc-900"
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-blue-600 text-white hover:bg-blue-700"
                    disabled={submitting}
                  >
                    {submitting ?
                      <Loader2 className="h-4 w-4 animate-spin" />
                    : isEditMode ?
                      "Save Changes"
                    : "Create Post"}
                  </Button>
                </div>
              </>
            }
          </form>
        </div>
      </div>
    </main>
  );
}
