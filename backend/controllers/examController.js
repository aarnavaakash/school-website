const Exam = require('../models/Exam');
const { isSameClass, normalizeClassName } = require('../utils/classHelper');

exports.getExams = async (req, res) => {
  try {
    const exams = await Exam.find().sort({ createdAt: -1 });
    res.json(exams);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getExamByClass = async (req, res) => {
  try {
    const targetClass = req.params.className;
    const allExams = await Exam.find().sort({ createdAt: -1 });

    // Find first exam that matches the normalized class name strictly without substring overlap
    const exam = allExams.find(e => isSameClass(e.class, targetClass));

    if (exam) {
      res.json(exam);
    } else {
      res.status(404).json({ message: 'No exam routine found for this class' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createOrUpdateExam = async (req, res) => {
  const { examName, class: className, routine } = req.body;
  try {
    const normalizedClass = normalizeClassName(className);
    const allExams = await Exam.find();
    let exam = allExams.find(e => isSameClass(e.class, normalizedClass));
    if (exam) {
      exam.class = normalizedClass;
      exam.examName = examName;
      exam.routine = routine;
      await exam.save();
    } else {
      exam = new Exam({ examName, class: normalizedClass, routine });
      await exam.save();
    }
    res.status(201).json(exam);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

exports.deleteExam = async (req, res) => {
  try {
    await Exam.findByIdAndDelete(req.params.id);
    res.json({ message: 'Exam routine deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
