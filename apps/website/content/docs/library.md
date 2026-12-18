---
title: Using the library
description: Save your own documents on the device and have the model answer from them.
section: Start
order: 6
---

The Library tab holds documents you choose to keep on the device: notes, manuals, reference text. When you ask a question in Chat, OFFGRID looks through them for matching passages and gives the best ones to the model along with your question. All of it happens on the device.

## Adding documents

- **Add a file** opens the system file picker. Text (`.txt`), Markdown (`.md`), HTML, CSV and JSON files up to 2 MB are accepted.
- **Paste text** saves anything you type or paste.

PDF, Word and scanned documents are not supported yet. Save the text out of them first.

OFFGRID keeps its own copy of the text. Deleting a document from the library does not touch the original file, and deleting the file does not remove the library copy.

## How answers use it

With **Use in chat** on, each question is matched against your documents and the best three passages are given to the model. Under the reply, "given from your library" lists the documents those passages came from; tap one to read the passage.

The `library on` line above the message box turns this on and off without leaving Chat.

If no passage matches, the model answers as it normally would, and no documents are listed.

## What to expect

- **It matches words, not meaning.** A passage is found when it shares words with your question. "Boiled" finds "boiling", but "make water safe" will not find a passage that only says "purify". Ask using the terms the document uses. Search by meaning is planned.
- **The model can still be wrong.** Being given a passage makes a correct answer more likely, not certain, and small models misread passages more often than large ones. Open the listed passage when the answer matters.
- **English works best.** Word endings are only trimmed for English. Other languages that put spaces between words are matched word for word. Chinese, Japanese and Thai are not split into words yet and will search poorly.
- **Long documents use the conversation's space.** The passages take up room the conversation would otherwise use, so very long chats fill up sooner with the library on.

## Privacy

Documents, the search index and the passages given to the model stay in the app's private storage. Nothing is uploaded. Deleting a document removes its text and its index entries.
