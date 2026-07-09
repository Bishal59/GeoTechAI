import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { blogApi, BlogPost, BlogTag } from "@/api/endpoints/blogApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  ArrowLeft,
  BookOpen,
  Edit3,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

function formatDate(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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

export default function BlogManager() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [editingBlogId, setEditingBlogId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tagList = useMemo(
    () =>
      tagsInput
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    [tagsInput],
  );

  const fetchBlogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await blogApi.listBlogs();
      setBlogs(results);
    } catch (err: any) {
      console.error("Failed to fetch blogs:", err);
      setError(err?.message || "Unable to load blog posts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
  }, []);

  const handleImagesChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const uploads = await Promise.all(
      files.map(
        (file) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === "string") {
                resolve(reader.result);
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

  const removeImage = (index: number) => {
    setImages((current) => current.filter((_, idx) => idx !== index));
  };

  const resetForm = () => {
    setTitle("");
    setTagsInput("");
    setDescription("");
    setImages([]);
    setEditingBlogId(null);
    setError(null);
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
      if (editingBlogId !== null) {
        await blogApi.updateBlog(editingBlogId, {
          title: title.trim(),
          description,
          tags: tagList,
          images,
        });
        toast({
          title: "Blog Updated",
          description: "Blog post updated successfully.",
          type: "success",
        });
      } else {
        await blogApi.createBlog({
          title: title.trim(),
          description,
          tags: tagList,
          images,
        });
        toast({
          title: "Blog Created",
          description: "Your blog post was published successfully.",
          type: "success",
        });
      }
      resetForm();
      fetchBlogs();
    } catch (err: any) {
      console.error("Failed to save blog:", err);
      toast({
        title: "Save Failed",
        description: err?.message || "Unable to submit blog post.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (blog: BlogPost) => {
    setEditingBlogId(blog.id ?? null);
    setTitle(blog.title || "");
    setTagsInput(
      (blog.tags || [])
        .map((tag) => (typeof tag === "string" ? tag : tag.title))
        .join(", "),
    );
    setDescription(blog.description || "");
    setImages(blog.images || []);
    document.getElementById("blog-create-form")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleCancelEdit = () => {
    resetForm();
  };

  const handleDelete = async (blog: BlogPost) => {
    if (!blog.id) return;
    const confirmed = window.confirm(
      `Delete blog post "${blog.title}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setSubmitting(true);
    try {
      await blogApi.deleteBlog(blog.id);
      toast({
        title: "Blog Deleted",
        description: "The blog post has been removed.",
        type: "success",
      });
      if (editingBlogId === blog.id) {
        resetForm();
      }
      fetchBlogs();
    } catch (err: any) {
      console.error("Failed to delete blog:", err);
      toast({
        title: "Delete Failed",
        description: err?.message || "Unable to delete blog post.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleNewPost = () => {
    resetForm();
    document.getElementById("blog-create-form")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <main className="flex-1 overflow-y-auto p-6 bg-zinc-950 text-white">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Blog Manager
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Publish new blog posts, manage article metadata, and preview the
              content structure for administrators.
            </p>
          </div>
          <Button
            variant="outline"
            className="gap-2 border-zinc-800 text-white hover:bg-zinc-900"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
          <section className="rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 shadow-xl shadow-black/20">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {editingBlogId ? "Edit Blog Post" : "New Blog Post"}
                </h2>
                <p className="text-sm text-zinc-400">
                  {editingBlogId ?
                    "Update the blog details and save your changes."
                  : "Add title, rich description, tags, and gallery images."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                {editingBlogId ?
                  <Button
                    type="button"
                    variant="outline"
                    className="text-white border-zinc-700 hover:bg-zinc-900"
                    onClick={handleCancelEdit}
                  >
                    Cancel
                  </Button>
                : null}
                <Button
                  type="submit"
                  form="blog-create-form"
                  className="bg-blue-600 text-white hover:bg-blue-700"
                  disabled={submitting}
                >
                  <Plus className="h-4 w-4" />
                  {editingBlogId ? "Update Post" : "Publish"}
                </Button>
              </div>
            </div>

            <form
              id="blog-create-form"
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                <div>
                  <Label htmlFor="blog-title">Title</Label>
                  <Input
                    id="blog-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="My First Blog"
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label htmlFor="blog-tags">Tags</Label>
                  <Input
                    id="blog-tags"
                    value={tagsInput}
                    onChange={(event) => setTagsInput(event.target.value)}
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
                          key={index}
                          className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
                        >
                          <img
                            src={image}
                            alt={`Blog upload ${index + 1}`}
                            className="h-36 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  : <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/50 p-6 text-center text-zinc-500">
                      No images uploaded yet.
                    </div>
                  }
                </div>
              </div>
            </form>
          </section>

          <aside className="space-y-6">
            <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 shadow-xl shadow-black/10">
              <h2 className="text-lg font-semibold text-white">
                Publish Notes
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-400">
                The blog post will be created through the admin-only API. Use a
                clear title, add at least one tag, and upload images for a
                better feed experience.
              </p>
            </div>
            <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 shadow-xl shadow-black/5">
              <div className="flex items-center gap-2 text-zinc-300">
                <BookOpen className="h-5 w-5 text-blue-400" />
                <span className="font-medium text-white">Best practice</span>
              </div>
              <ul className="mt-4 space-y-3 text-sm text-zinc-400">
                <li>Keep descriptions rich and scannable.</li>
                <li>Use 2–4 tags to categorize the article.</li>
                <li>Upload at least one hero image.</li>
              </ul>
            </div>
          </aside>
        </div>

        <section className="rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 shadow-xl shadow-black/20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white">Blog Posts</h2>
              <p className="mt-1 text-sm text-zinc-400">
                Preview blog entries created through the admin API.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="text-sm text-zinc-400">
                {blogs.length} post{blogs.length === 1 ? "" : "s"}
              </div>
              <Button
                variant="outline"
                className="inline-flex items-center gap-2 border-zinc-700 text-white hover:border-blue-500 hover:bg-zinc-900"
                onClick={handleNewPost}
              >
                <Plus className="h-4 w-4" />
                Create Post
              </Button>
            </div>
          </div>

          {loading ?
            <div className="flex items-center justify-center py-16 text-zinc-400">
              <Loader2 className="mr-3 h-5 w-5 animate-spin" />
              Loading blog posts...
            </div>
          : error ?
            <div className="rounded-2xl border border-red-900/50 bg-red-950/50 p-4 text-sm text-red-300 mt-6">
              {error}
            </div>
          : blogs.length === 0 ?
            <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/50 p-10 text-center text-zinc-500 mt-6">
              No blog posts found. Create the first post using the form above.
            </div>
          : <div className="mt-6 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950/70">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-zinc-900/70 border-b border-zinc-800/70">
                    <TableRow className="text-zinc-400">
                      <TableHead className="w-24 text-[11px] uppercase tracking-[0.18em] py-3">
                        Title
                      </TableHead>
                      <TableHead className="text-[11px] uppercase tracking-[0.18em] py-3">
                        Tags
                      </TableHead>
                      <TableHead className="text-[11px] uppercase tracking-[0.18em] py-3 text-center">
                        Images
                      </TableHead>
                      <TableHead className="text-[11px] uppercase tracking-[0.18em] py-3 text-center">
                        Slug
                      </TableHead>
                      <TableHead className="text-[11px] uppercase tracking-[0.18em] py-3 text-right">
                        Published
                      </TableHead>
                      <TableHead className="text-[11px] uppercase tracking-[0.18em] py-3 text-center">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {blogs.map((blog) => (
                      <TableRow
                        key={blog.id ?? blog.slug ?? blog.title}
                        className="border-b border-zinc-800/70 hover:bg-zinc-900/50"
                      >
                        <TableCell className="py-3 font-medium text-white">
                          {blog.title}
                        </TableCell>
                        <TableCell className="py-3 text-sm text-zinc-300">
                          <div className="flex flex-wrap gap-2">
                            {((blog.tags || []) as BlogTag[]).map((tag) => {
                              const tagTitle =
                                typeof tag === "string" ? tag : tag.title;
                              const tagKey =
                                typeof tag === "string" ? tag : (
                                  (tag.id ?? tag.title)
                                );
                              return (
                                <span
                                  key={tagKey}
                                  className="rounded-full border border-zinc-700 bg-zinc-950/80 px-2 py-1 text-[11px] uppercase tracking-[0.16em] text-zinc-300"
                                >
                                  {tagTitle}
                                </span>
                              );
                            })}
                          </div>
                        </TableCell>
                        <TableCell className="py-3 text-center text-zinc-300">
                          {blog.images?.length ?? 0}
                        </TableCell>
                        <TableCell className="py-3 text-center text-sm text-zinc-400">
                          {blog.slug || "—"}
                        </TableCell>
                        <TableCell className="py-3 text-right text-sm text-zinc-400">
                          {formatDate(blog.created_at)}
                        </TableCell>
                        <TableCell className="py-3 text-center">
                          <div className="inline-flex items-center gap-2 justify-center">
                            <Button
                              type="button"
                              variant="ghost"
                              className="h-8 min-h-0 min-w-0 rounded-md border border-zinc-800 bg-zinc-950/80 px-2 text-zinc-300 hover:border-blue-500 hover:text-white"
                              onClick={() => handleEdit(blog)}
                            >
                              <Edit3 className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              className="h-8 min-h-0 min-w-0 rounded-md border border-zinc-800 bg-zinc-950/80 px-2 text-red-400 hover:border-red-500 hover:text-red-200"
                              onClick={() => handleDelete(blog)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          }
        </section>
      </div>
    </main>
  );
}
