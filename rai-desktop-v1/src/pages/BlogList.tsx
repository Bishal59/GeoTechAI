import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { blogApi, BlogPost } from "@/api/endpoints/blogApi";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Loader2, Plus, Edit3, Trash2 } from "lucide-react";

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

export default function BlogList() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchBlogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await blogApi.listBlogs();
      setBlogs(data);
    } catch (err: any) {
      console.error("Failed to load blogs:", err);
      setError(err?.message || "Unable to fetch blog posts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
  }, []);

  const handleDelete = async (blog: BlogPost) => {
    if (!blog.id) {
      toast({
        title: "Delete failed",
        description: "Blog post ID is missing.",
        type: "error",
      });
      return;
    }

    const confirmed = window.confirm(`Delete blog post "${blog.title}"?`);
    if (!confirmed) return;

    setDeletingId(blog.id);
    try {
      await blogApi.deleteBlog(blog.id);
      toast({
        title: "Deleted",
        description: "Blog post was deleted successfully.",
        type: "success",
      });
      fetchBlogs();
    } catch (err: any) {
      console.error("Unable to delete blog post:", err);
      toast({
        title: "Delete failed",
        description: err?.message || "Could not delete blog post.",
        type: "error",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto p-6 bg-zinc-950 text-white">
      <div className="container mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Blog Posts
            </h1>
            <p className="mt-2 text-sm text-zinc-400 max-w-2xl">
              View all published posts, edit existing entries, or start a new
              blog.
            </p>
          </div>
          <Button
            className="bg-blue-700 hover:bg-blue-800 text-white font-semibold flex items-center gap-2 px-4 shadow-lg cursor-pointer"
            onClick={() => navigate("/blog/create")}
          >
            <Plus className="h-4 w-4" />
            Create Post
          </Button>
        </div>

        <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/30 backdrop-blur-md overflow-hidden shadow-xl">
          {loading ?
            <div className="flex items-center justify-center py-16 text-zinc-400">
              <Loader2 className="mr-3 h-5 w-5 animate-spin" />
              Loading blog posts...
            </div>
          : error ?
            <div className="rounded-2xl border border-red-900/50 bg-red-950/50 p-4 text-sm text-red-300">
              {error}
            </div>
          : blogs.length === 0 ?
            <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/50 p-10 text-center text-zinc-500">
              No blog posts available yet.
            </div>
          : <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-zinc-900/60 border-b border-zinc-800/60">
                  <TableRow className="hover:bg-transparent border-zinc-800/60 text-zinc-400">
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
                      className="hover:bg-zinc-900/30 border-b border-zinc-800/40 last:border-0 transition-colors"
                    >
                      <TableCell className="py-3 font-medium text-white">
                        {blog.title}
                      </TableCell>
                      <TableCell className="py-3 text-sm text-zinc-300">
                        <div className="flex flex-wrap gap-2">
                          {(blog.tags || []).map((tag) => {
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
                            onClick={() => navigate(`/blog/${blog.id}`)}
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-8 min-h-0 min-w-0 rounded-md border border-zinc-800 bg-zinc-950/80 px-2 text-red-400 hover:border-red-500 hover:text-red-200"
                            onClick={() => handleDelete(blog)}
                            disabled={deletingId === blog.id}
                          >
                            {deletingId === blog.id ?
                              <Loader2 className="h-4 w-4 animate-spin" />
                            : <Trash2 className="h-4 w-4" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          }
        </div>
      </div>
    </main>
  );
}
