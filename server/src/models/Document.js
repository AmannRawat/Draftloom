import mongoose from 'mongoose';

export function createEmptyTiptapDoc() {
  return {
    type: 'doc',
    content: [{ type: 'paragraph' }],
  };
}

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      default: 'Untitled Document',
      maxlength: [150, 'Title must be 150 characters or fewer'],
    },
    content: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      default: createEmptyTiptapDoc,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner is required'],
      index: true,
    },
    sharedWith: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id?.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const Document =
  mongoose.models.Document || mongoose.model('Document', documentSchema);

export default Document;

