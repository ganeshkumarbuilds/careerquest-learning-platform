const router = require("express").Router();
const Roadmap = require("../models/Roadmap");
const levelsByCareer = require("../data/roadmap");

router.get("/:career", async (req, res) => {
  const career = req.params.career;
  const levels = Object.hasOwn(levelsByCareer, career) ? levelsByCareer[career] : [];
  const saved = await Roadmap.findOne({ career });
  if (!saved && !levels.length) return res.status(404).json({ msg: "Roadmap not found" });
  const topics = saved?.topics?.length ? saved.topics : levels.flatMap(level =>
    level.resources.map(resource => ({
      title: resource.title, description: level.title, lectureUrl: resource.url,
    }))
  );
  res.json({ roadmap: { career, topics }, levels });
});

module.exports = router;
