import tracks from './roadmap.json';

// Older API deployments and seeded rows can still return retired videos.
// Keep topic titles stable because the learner's completed lectures use them.
const resources = new Map(Object.entries(tracks).map(([career, levels]) => [
  career, new Map(levels.flatMap(level => level.resources.map(resource => [resource.title, resource]))),
]));

export function learningResource(career, topic) {
  return resources.get(career)?.get(topic.title) || {
    title: topic.title, channel: topic.channel, url: topic.lectureUrl || topic.url,
  };
}
