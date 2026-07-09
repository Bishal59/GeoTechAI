import { Button } from "@/components/ui/button";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronRight,
  Plus,
  FolderOpen,
  Trash2,
  Save,
  Loader2,
} from "lucide-react";
import { useState } from "react";
import FetchClient from "@/api/utils/FetchClient";
import { useToast } from "@/hooks/use-toast";

// --- Types ---
import { TopicItem, SubTopicItem } from "@/pages/GeoTechReport";

// --- SubTopic Sortable Item ---
function SortableSubTopicItem({
  subtopic,
  onChange,
  onDelete,
}: {
  subtopic: SubTopicItem;
  onChange: (id: string, newTitle: string) => void;
  onDelete: (id: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: subtopic.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 p-2 bg-background border border-gray-700/50 rounded-lg group ${
        isDragging ? "shadow-md ring-1 ring-blue-500" : ""
      }`}
    >
      <div
        {...attributes}
        {...listeners}
        className="cursor-pointer text-muted-foreground p-1 hover:text-foreground"
      >
        <GripVertical className="w-4 h-4" />
      </div>
      <input
        type="text"
        value={subtopic.title}
        onChange={(e) => onChange(subtopic.id, e.target.value)}
        className="flex-1 bg-transparent border-none text-sm text-foreground focus:outline-none focus:ring-0"
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(subtopic.id);
        }}
        className="text-muted-foreground hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

// --- Topic Sortable Item ---
function SortableTopicItem({
  topic,
  onToggleEnabled,
  onToggleExpand,
  onChangeTitle,
  onDeleteTopic,
  onAddSubTopic,
  onChangeSubTopicTitle,
  onDeleteSubTopic,
  onSubTopicDragEnd,
  onSaveTopic,
  onSaveSubTopics,
}: {
  topic: TopicItem;
  onToggleEnabled: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onChangeTitle: (id: string, newTitle: string) => void;
  onDeleteTopic: (id: string) => void;
  onAddSubTopic: (id: string) => void;
  onChangeSubTopicTitle: (
    topicId: string,
    subId: string,
    title: string,
  ) => void;
  onDeleteSubTopic: (topicId: string, subId: string) => void;
  onSubTopicDragEnd: (topicId: string, event: DragEndEvent) => void;
  onSaveTopic: (id: string) => Promise<void>;
  onSaveSubTopics: (topicId: string) => Promise<void>;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingSubTopics, setIsSavingSubTopics] = useState(false);

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSaving(true);
    try {
      await onSaveTopic(topic.id);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSubTopics = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSavingSubTopics(true);
    try {
      await onSaveSubTopics(topic.id);
    } finally {
      setIsSavingSubTopics(false);
    }
  };
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: topic.id });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
    zIndex: isDragging ? 20 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group bg-background border ${
        topic.isEnabled ?
          "border-gray-700 shadow-sm"
        : "border-gray-800 opacity-70"
      } rounded-xl overflow-hidden mb-4 transition-colors`}
    >
      <div className="flex items-center gap-4 p-4">
        {/* Topic Drag Handle */}
        <div
          {...attributes}
          {...listeners}
          className="cursor-pointer text-muted-foreground hover:text-foreground"
        >
          <GripVertical className="w-5 h-5" />
        </div>

        {/* Enabled Checkbox */}
        <button
          type="button"
          onClick={() => onToggleEnabled(topic.id)}
          className="text-blue-500 hover:text-blue-600 transition-colors"
        >
          {topic.isEnabled ?
            <CheckSquare className="w-5 h-5 bg-blue-500/10 rounded" />
          : <Square className="w-5 h-5 text-muted-foreground" />}
        </button>

        {/* Title Input */}
        <input
          type="text"
          value={topic.title}
          onChange={(e) => onChangeTitle(topic.id, e.target.value)}
          className={`flex-1 bg-transparent border-none text-base font-semibold focus:outline-none focus:ring-0 ${
            !topic.isEnabled && "line-through text-muted-foreground"
          }`}
          disabled={!topic.isEnabled}
        />

        {/* Save / Update Topic Button */}
        {(topic.id.startsWith("t-custom-") ||
          topic.title !== topic.originalTitle) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSave}
            disabled={isSaving || !topic.isEnabled}
            className="text-xs text-green-500 hover:text-green-600 hover:bg-green-500/10 disabled:cursor-not-allowed"
          >
            {isSaving ?
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            : <Save className="w-4 h-4 mr-1" />}
            {topic.id.startsWith("t-custom-") ? "Save Topic" : "Update Topic"}
          </Button>
        )}

        {/* Delete Topic Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDeleteTopic(topic.id);
          }}
          className="text-muted-foreground hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
          title="Delete Topic"
        >
          <Trash2 className="w-4 h-4" />
        </button>

        {/* Expand/Collapse Toggle */}
        <button
          type="button"
          onClick={() => onToggleExpand(topic.id)}
          className="text-muted-foreground hover:text-foreground p-1"
        >
          {topic.isExpanded ?
            <ChevronDown className="w-5 h-5" />
          : <ChevronRight className="w-5 h-5" />}
        </button>
      </div>

      {/* Subtopics Area (only if expanded) */}
      {topic.isExpanded && topic.isEnabled && (
        <div className="px-14 pb-4 space-y-3 bg-muted/5 border-t border-gray-700/50 pt-3">
          {topic.subtopics.length > 0 ?
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={(e) => onSubTopicDragEnd(topic.id, e)}
            >
              <SortableContext
                items={topic.subtopics.map((s) => s.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="flex flex-col gap-2">
                  {topic.subtopics.map((subtopic) => (
                    <SortableSubTopicItem
                      key={subtopic.id}
                      subtopic={subtopic}
                      onChange={(id, title) =>
                        onChangeSubTopicTitle(topic.id, id, title)
                      }
                      onDelete={(id) => onDeleteSubTopic(topic.id, id)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          : <p className="text-xs text-muted-foreground italic pl-2">
              No subtopics yet.
            </p>
          }

          <div className="flex items-center gap-2 mt-2">
            {!topic.id.startsWith("t-custom-") ?
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onAddSubTopic(topic.id)}
                className="text-xs text-blue-500 hover:text-blue-600 hover:bg-blue-500/10"
              >
                <Plus className="w-4 h-4 mr-1" /> Add Subtopic
              </Button>
            : <p className="text-[10px] text-orange-400 italic px-2">
                Save the topic first to add subtopics.
              </p>
            }

            {topic.subtopics.length > 0 &&
              topic.subtopics.some(
                (s) =>
                  s.id.startsWith("s-custom-") || s.title !== s.originalTitle,
              ) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSaveSubTopics}
                  disabled={isSavingSubTopics}
                  className="text-xs text-green-500 hover:text-green-600 hover:bg-green-500/10 disabled:cursor-not-allowed"
                >
                  {isSavingSubTopics ?
                    <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  : <Save className="w-4 h-4 mr-1" />}
                  Save Subtopics
                </Button>
              )}
          </div>
        </div>
      )}
    </div>
  );
}

// --- Main Integration Component ---
export default function TopicsSelectionStep({
  topics,
  setTopics,
  projectId,
  fetchTopics,
}: {
  topics: TopicItem[];
  setTopics: (
    topics: TopicItem[] | ((prev: TopicItem[]) => TopicItem[]),
  ) => void;
  projectId: string | null;
  fetchTopics: () => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const { toast } = useToast();

  // --- Handlers for Topics ---
  const handleTopicDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = topics.findIndex((t) => t.id === active.id);
      const newIndex = topics.findIndex((t) => t.id === over.id);
      const newTopics = arrayMove(topics, oldIndex, newIndex);

      setTopics(newTopics);

      // Automatic sync
      if (projectId) {
        try {
          const apiClient = FetchClient.create();
          const payload = {
            topics: newTopics.map((t, idx) => ({
              id: t.id.startsWith("t-custom-") ? 0 : Number(t.id),
              title: t.title,
              order: idx + 1,
            })),
          };
          await apiClient.put(
            `/report/project/${projectId}/topics`,
            JSON.stringify(payload),
            { "Content-Type": "application/json" },
          );
        } catch (err) {
          console.error("Failed to sync topic reorder:", err);
        }
      }
    }
  };

  const toggleTopicEnabled = (id: string) => {
    setTopics((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isEnabled: !t.isEnabled } : t)),
    );
  };

  const toggleTopicExpand = (id: string) => {
    setTopics((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isExpanded: !t.isExpanded } : t)),
    );
  };

  const changeTopicTitle = (id: string, newTitle: string) => {
    setTopics((prev) =>
      prev.map((t) => (t.id === id ? { ...t, title: newTitle } : t)),
    );
  };

  const deleteTopic = async (id: string) => {
    // Unsaved (temp) topics — just remove from state
    if (id.startsWith("t-custom-")) {
      setTopics((prev) => prev.filter((t) => t.id !== id));
      toast({
        title: "Topic removed",
        description: "Unsaved topic has been removed from the list.",
        type: "success",
      });
      return;
    }
    if (!projectId) {
      toast({
        title: "Error",
        description: "Project ID is not available.",
        type: "error",
      });
      return;
    }
    try {
      const apiClient = FetchClient.create();
      await apiClient.delete(`/report/topic/${id}`);
      setTopics((prev) => prev.filter((t) => t.id !== id));
      toast({
        title: "Topic deleted",
        description: "The topic has been successfully deleted.",
        type: "success",
      });
    } catch (err) {
      console.error("Failed to delete topic:", err);
      toast({
        title: "Failed to delete",
        description: "Could not delete the topic. Please try again.",
        type: "error",
      });
    }
  };

  const addCustomTopic = () => {
    const newTopic: TopicItem = {
      id: `t-custom-${Date.now()}`,
      title: "New Custom Topic",
      isEnabled: true,
      isExpanded: true,
      subtopics: [],
    };
    setTopics([...topics, newTopic]);
  };

  // --- Save / Update a single topic via API ---
  const handleSaveTopic = async (id: string) => {
    if (!projectId) {
      toast({
        title: "Error",
        description:
          "Project ID is not available. Please complete previous steps.",
        type: "error",
      });
      return;
    }

    const topic = topics.find((t) => t.id === id);
    if (!topic) return;

    const apiClient = FetchClient.create();
    const isNew = id.startsWith("t-custom-");
    const order = topics.findIndex((t) => t.id === id) + 1;

    try {
      if (isNew) {
        // POST — create single new topic: { title, order }
        const payload = {
          title: topic.title,
          order,
        };
        const response = await apiClient.post(
          `/report/project/${projectId}/topics`,
          JSON.stringify(payload),
          { "Content-Type": "application/json" },
        );
        const data = await response.json();
        // Replace the temp id with the real backend ID
        const newId = String(
          data?.topic?.ID ?? data?.topic?.id ?? data?.ID ?? data?.id ?? id,
        );
        setTopics((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, id: newId, originalTitle: topic.title } : t,
          ),
        );
        fetchTopics();
        toast({
          title: "Topic created",
          description: "New custom topic has been saved successfully.",
          type: "success",
        });
      } else {
        // PUT (bulk) — update existing topic: { topics: [{id, title, order}] }
        const payload = {
          topics: [
            {
              id: Number(id),
              title: topic.title,
              order,
            },
          ],
        };
        await apiClient.put(
          `/report/project/${projectId}/topics`,
          JSON.stringify(payload),
          { "Content-Type": "application/json" },
        );
        setTopics((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, originalTitle: topic.title } : t,
          ),
        );
        fetchTopics();
        toast({
          title: "Topic updated",
          description: "Topic details have been updated.",
          type: "success",
        });
      }
    } catch (err) {
      console.error("Failed to save topic:", err);
      toast({
        title: "Save failed",
        description: `Could not ${isNew ? "create" : "update"} topic.`,
        type: "error",
      });
    }
  };

  // --- Save subtopics for a topic via bulk PUT ---
  const handleSaveSubTopics = async (topicId: string) => {
    if (!projectId) {
      toast({
        title: "Error",
        description: "Project ID is not available.",
        type: "error",
      });
      return;
    }

    const topic = topics.find((t) => t.id === topicId);
    if (!topic || topic.subtopics.length === 0) return;

    const apiClient = FetchClient.create();

    // POST /report/topic/:topicId/bulk-subtopics
    // payload: { subtopics: [{title, order}] }
    const payload = {
      subtopics: topic.subtopics.map((sub, index) => ({
        title: sub.title,
        order: index + 1,
      })),
    };

    try {
      await apiClient.post(
        `/report/topic/${topicId}/bulk-subtopics`,
        JSON.stringify(payload),
        { "Content-Type": "application/json" },
      );
      setTopics((prev) =>
        prev.map((t) =>
          t.id === topicId ?
            {
              ...t,
              subtopics: t.subtopics.map((s) => ({
                ...s,
                originalTitle: s.title,
              })),
            }
          : t,
        ),
      );
      fetchTopics();
      toast({
        title: "Subtopics saved",
        description: "All subtopics have been updated successfully.",
        type: "success",
      });
    } catch (err) {
      console.error("Failed to save subtopics:", err);
      toast({
        title: "Save failed",
        description: "Could not save subtopics. Please try again.",
        type: "error",
      });
    }
  };

  // --- Handlers for Subtopics ---
  const handleSubTopicDragEnd = async (
    topicId: string,
    event: DragEndEvent,
  ) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const topic = topics.find((t) => t.id === topicId);
      if (!topic) return;

      const oldIndex = topic.subtopics.findIndex((s) => s.id === active.id);
      const newIndex = topic.subtopics.findIndex((s) => s.id === over.id);
      const newSubTopics = arrayMove(topic.subtopics, oldIndex, newIndex);

      setTopics((prev) =>
        prev.map((t) =>
          t.id === topicId ? { ...t, subtopics: newSubTopics } : t,
        ),
      );

      // Automatic sync
      try {
        const apiClient = FetchClient.create();
        const payload = {
          subtopics: newSubTopics.map((s, idx) => ({
            id: s.id.startsWith("s-custom-") ? 0 : Number(s.id),
            title: s.title,
            order: idx + 1,
          })),
        };
        await apiClient.put(
          `/report/topic/${topicId}/subtopics`,
          JSON.stringify(payload),
          { "Content-Type": "application/json" },
        );
      } catch (err) {
        console.error("Failed to sync subtopic reorder:", err);
      }
    }
  };

  const changeSubTopicTitle = (
    topicId: string,
    subId: string,
    newTitle: string,
  ) => {
    setTopics((prev) =>
      prev.map((t) => {
        if (t.id === topicId) {
          return {
            ...t,
            subtopics: t.subtopics.map((s) =>
              s.id === subId ? { ...s, title: newTitle } : s,
            ),
          };
        }
        return t;
      }),
    );
  };

  const addSubTopic = (topicId: string) => {
    setTopics((prev) =>
      prev.map((t) => {
        if (t.id === topicId) {
          return {
            ...t,
            subtopics: [
              ...t.subtopics,
              {
                id: `s-custom-${Date.now()}`,
                title: "New Subtopic",
              },
            ],
          };
        }
        return t;
      }),
    );
  };

  const deleteSubTopic = async (topicId: string, subId: string) => {
    const removeFromState = () =>
      setTopics((prev) =>
        prev.map((t) => {
          if (t.id === topicId) {
            return {
              ...t,
              subtopics: t.subtopics.filter((s) => s.id !== subId),
            };
          }
          return t;
        }),
      );

    // Unsaved (temp) subtopics — just remove from state
    if (subId.startsWith("s-custom-")) {
      removeFromState();
      toast({
        title: "Subtopic removed",
        description: "Unsaved subtopic has been removed.",
        type: "success",
      });
      return;
    }
    try {
      const apiClient = FetchClient.create();
      await apiClient.delete(`/report/subtopic/${subId}`);
      removeFromState();
      toast({
        title: "Subtopic deleted",
        description: "Subtopic has been permanently deleted.",
        type: "success",
      });
    } catch (err) {
      console.error("Failed to delete subtopic:", err);
      toast({
        title: "Delete failed",
        description: "Could not delete subtopic. Please try again.",
        type: "error",
      });
    }
  };

  // Derived state for the right sidebar
  const enabledTopics = topics.filter((t) => t.isEnabled);

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      {/* <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4 flex items-center gap-3">
        <Sparkles className="w-5 h-5 text-blue-500" />
        <p className="text-sm font-medium text-blue-500">
          AI has suggested these topics based on your uploaded template.
        </p>
      </div> */}

      <div>
        <p className="text-foreground font-semibold text-sm">STEP 05</p>
        <h1 className="text-3xl font-bold mt-2">Topics Selection</h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Refine the structure of your report by adding, removing, or reordering
          key sections below. Expand a topic to manage its subtopics.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Side: Draggable List */}
        <div className="lg:col-span-2">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleTopicDragEnd}
          >
            <SortableContext
              items={topics.map((t) => t.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="flex flex-col">
                {topics.map((topic) => (
                  <SortableTopicItem
                    key={topic.id}
                    topic={topic}
                    onToggleEnabled={toggleTopicEnabled}
                    onToggleExpand={toggleTopicExpand}
                    onChangeTitle={changeTopicTitle}
                    onDeleteTopic={deleteTopic}
                    onAddSubTopic={addSubTopic}
                    onChangeSubTopicTitle={changeSubTopicTitle}
                    onDeleteSubTopic={deleteSubTopic}
                    onSubTopicDragEnd={handleSubTopicDragEnd}
                    onSaveTopic={handleSaveTopic}
                    onSaveSubTopics={handleSaveSubTopics}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <Button
            variant="outline"
            onClick={addCustomTopic}
            className="w-full border-dashed border-gray-600 mt-2 hover:border-gray-500 hover:bg-muted/10 h-14"
          >
            <Plus className="h-5 w-5 mr-2 text-muted-foreground" />
            ADD CUSTOM TOPIC
          </Button>
        </div>

        {/* Right Side: Report Structure Reference & Status */}
        <div className="bg-muted/10 border border-gray-700 rounded-xl p-6 sticky top-6">
          <h2 className="text-sm font-bold tracking-wider uppercase text-foreground mb-6">
            REPORT STRUCTURE
          </h2>

          <div className="space-y-6 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
            {enabledTopics.length === 0 ?
              <p className="text-sm text-muted-foreground italic">
                No topics enabled.
              </p>
            : enabledTopics.map((topic, index) => (
                <div key={topic.id} className="space-y-2">
                  <div className="flex items-start gap-2">
                    <FolderOpen className="w-4 h-4 text-blue-500 mt-1 shrink-0" />
                    <span className="text-sm font-bold text-foreground uppercase">
                      {index + 1}.0 {topic.title || "Untitled"}
                    </span>
                  </div>
                  {topic.subtopics.length > 0 && (
                    <div className="pl-6 space-y-2 border-l border-gray-700/50 ml-2">
                      {topic.subtopics.map((sub, sIndex) => (
                        <div
                          key={sub.id}
                          className="flex items-start gap-2 group"
                        >
                          <div className="w-1 h-1 rounded-full bg-blue-500/50 mt-2 shrink-0 group-hover:bg-blue-500 transition-colors" />
                          <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors">
                            {index + 1}.{sIndex + 1} {sub.title || "Untitled"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            }
          </div>

          {/* <div className="mt-8 pt-6 border-t border-gray-700">
            <div className="bg-background border border-gray-700 rounded-lg p-5 shadow-sm">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Structure Strength
                </span>
                <span className="text-xs font-bold text-blue-500">92%</span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden mb-4">
                <div className="h-full bg-blue-500 w-[92%] rounded-full" />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Your report contains all required regulatory chapters for a
                standard Type A investigation.
              </p>
            </div>
          </div> */}
        </div>
      </div>
    </div>
  );
}
