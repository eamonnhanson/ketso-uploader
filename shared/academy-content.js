/* Read-only portal adapter. Editorial content lives in the Render course registry. */
(function (global) {
  const hosts = ['www.ketso.nl', 'youtube.com', 'www.youtube.com', 'youtu.be', 'wayground.com'];
  function safeUrl(value, allowed = hosts) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password && !url.port && allowed.includes(url.hostname) ? value : null;
    } catch { return null; }
  }
  function renderItem(document, title, item, label, lessonKey) {
    const li = document.createElement('li');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = title + (label ? ' — ' + label : '');
    details.append(summary); li.append(details);
    const add = (tag, text) => { const el = document.createElement(tag); el.textContent = text; details.append(el); return el; };
    const link = (text, url) => {
      if (!url) return;
      const a = add('a', text); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.className = 'lesson-link';
    };
    const source = safeUrl(item.sourceUrl, ['www.ketso.nl', 'youtube.com', 'www.youtube.com', 'youtu.be']);
    add('h3', 'Watch');
    const video = item.video || {};
    const videoUrl = safeUrl(video.url, ['youtube.com', 'www.youtube.com', 'youtu.be']);
    if (videoUrl) {
      link('Open video on YouTube (new tab)', videoUrl);
      if (video.provider === 'youtube' && /^[A-Za-z0-9_-]{11}$/.test(video.id || '')) {
        const button = add('button', 'Load video player'); button.type = 'button';
        button.addEventListener('click', () => {
          const frame = document.createElement('iframe');
          frame.src = 'https://www.youtube-nocookie.com/embed/' + video.id;
          frame.title = title + ' — YouTube video';
          frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
          frame.setAttribute('allowfullscreen', ''); frame.referrerPolicy = 'no-referrer';
          frame.className = 'lesson-video'; button.replaceWith(frame);
        }, { once: true });
        add('p', 'The player connects to YouTube only when you load it. For a slow connection or a blocked player, use the video link.');
      }
    } else add('p', 'Video details are not available here yet.');
    link(source && new URL(source).hostname === 'www.ketso.nl' ? 'Open original lesson page (new tab)' : 'Open original source (new tab)', source);
    add('h3', 'Do');
    const quiz = safeUrl(item.quizUrl, ['wayground.com']);
    if (quiz) { link('Open quiz (new tab)', quiz); add('p', 'If the quiz link has expired, check the original lesson page.'); }
    else add('p', 'No verified quiz link is available here yet. Check the original source for any activities.');
    add('p', typeof item.practical === 'string' ? item.practical : 'Practical instructions are not available here yet. Check the original source.');
    add('h3', 'Upload / Reflect');
    if (typeof item.reflection === 'string') add('p', item.reflection);
    else add('p', 'Reflection instructions are not available here yet.');
    if(lessonKey && global.KetsoAcademySubmissions)global.KetsoAcademySubmissions.mount(details,lessonKey);
    else add('p', (lessonKey ? 'Integrated lesson submission is not yet available. ' : 'This resource does not accept assessed submissions. ') + 'Viewing videos or opening quizzes does not award points or mark a lesson complete.');
    return li;
  }
  async function load({ document, list, fallback, fetch: request }) {
    const status = document.createElement('p'); status.setAttribute('role', 'status');
    status.textContent = 'Loading lesson details…'; list.before(status);
    try {
      const response = await request('https://ptb-tree-map.onrender.com/api/academy-courses', {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error('unavailable');
      const data = await response.json(); const course = data.courses?.online_tree_planting;
      if (!data.ok || !course || !Array.isArray(course.requiredLessons) || !course.lessons) throw new Error('unavailable');
      list.replaceChildren();
      if (!course.content?.lessons || !Array.isArray(course.content.resources)) {
        for (const id of course.requiredLessons) {
          const li = document.createElement('li'); li.textContent = course.lessons[id] || id; list.append(li);
        }
        status.textContent = 'Lesson details are not available from the course service yet. The course outline is shown below.';
        return;
      }
      for (const id of course.requiredLessons) {
        list.append(renderItem(document, course.lessons[id] || id, course.content.lessons[id] || {}, undefined, id));
      }
      for (const kind of ['introductory', 'supplementary']) {
        const resources = course.content.resources.filter(item => item.kind === kind);
        if (!resources.length) continue;
        const section = document.createElement('section'); section.className = 'lesson-resources';
        const heading = document.createElement('h2'); heading.textContent = kind === 'introductory' ? 'Welcome' : 'Supplementary learning';
        const note = document.createElement('p'); note.textContent = kind === 'introductory'
          ? 'Introductory material does not complete onboarding or award points.'
          : 'Optional learning, not assessed and not counted towards course completion or points.';
        const items = document.createElement('ul'); items.className = 'lesson-list';
        for (const item of resources) items.append(renderItem(document, item.title, item, kind));
        section.append(heading, note, items);
        if (kind === 'introductory') list.before(section); else list.after(section);
      }
      status.textContent = 'Select a lesson to see its video and available activities. Your existing progress is unchanged.';
    } catch {
      list.replaceChildren(); fallback();
      status.textContent = 'Lesson details could not be loaded. The existing outline is shown below. Please reload to try again.';
    }
  }
  global.KetsoAcademyContent = { load, safeUrl, renderItem };
})(typeof window === 'undefined' ? globalThis : window);
