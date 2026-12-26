import { createHash } from 'node:crypto';
import { avatarBytes, validateIndex } from '../../scripts/community-index.mjs';

export function communityLibrary(index) {
  validateIndex(index);
  const assets = new Map();
  const views = index.views.map((view) => {
    let avatarAsset = null;
    if (view.avatarImage) {
      const bytes = avatarBytes(view.avatarImage);
      const extension = view.avatarImage.type === 'image/png' ? 'png' : 'jpg';
      avatarAsset = `assets/community-${createHash('sha256').update(bytes).digest('hex')}.${extension}`;
      assets.set(avatarAsset, bytes);
    }
    const repository = `https://github.com/${encodeURIComponent(view.owner)}/${encodeURIComponent(view.repository)}`;
    const fileURL = `${repository}/blob/${view.commit}/${view.path.split('/').map(encodeURIComponent).join('/')}`;
    return { ...view, avatarAsset, fileURL };
  });
  return { ...index, views, assets };
}
