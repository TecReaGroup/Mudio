import { render, screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/app/App';
import { PlayerApp } from '../../src/app/PlayerApp';

/** Mounts the library window and waits until settings and the library have loaded. */
export async function renderLibraryWindow() {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('searchbox');
  return user;
}

/** Mounts the player window and waits until the player's effects, which attach its event listeners, have run. */
export async function renderPlayerWindow() {
  const user = userEvent.setup();
  render(<PlayerApp />);
  const playlistPanel = await screen.findByRole('complementary', { name: 'Playlist' });
  // NOTE: findBy resolves on the DOM commit, but React runs passive effects in a later task; under CPU load a test
  // could fire keydown or pause before the player listened for it. The keyframe request is made by an effect of the
  // same commit, so once it has been made every listener of that commit is attached.
  await waitFor(() => expect(window.mudio.media.keyframeTimes).toHaveBeenCalled());
  return { user, playlistPanel };
}
