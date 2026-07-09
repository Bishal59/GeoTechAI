import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import { useContext } from 'react';
import { SitePhotosContext } from './SitePhotosContext';
import { SitePhotosSection } from './SitePhotosSection';

export const SiteImagesExtension = Node.create({
  name: 'siteImages',
  group: 'block',
  atom: true,

  parseHTML() {
    return [{ tag: 'site_images' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['site_images', mergeAttributes(HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(SitePhotosComponent);
  },
});

function SitePhotosComponent() {
  const context = useContext(SitePhotosContext);
  if (!context) return null;

  return (
    <NodeViewWrapper>
      <div contentEditable={false}>
        <SitePhotosSection {...context} />
      </div>
    </NodeViewWrapper>
  );
}
