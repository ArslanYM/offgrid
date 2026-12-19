---
title: Using the library
description: Save your own documents on the device and have the model answer from them.
section: Start
order: 6
---

The Library tab holds documents you choose to keep on the device: notes, manuals, reference text. When you ask a question in Chat, OFFGRID looks through them for matching passages and gives the best ones to the model along with your question. All of it happens on the device.

## Adding documents

- **Add a file** opens the system file picker. PDF, text (`.txt`), Markdown (`.md`), HTML, CSV and JSON files are accepted.
- **Paste text** saves anything you type or paste.

### PDF files

OFFGRID reads the text out of the PDF on the device and saves that; the pictures, fonts and layout are not kept. A PDF file can be up to 30 MB, and the text in it up to 2 MB, which is roughly 800 pages of a book.

Some PDFs cannot be added, and the app says which case it is:

- **Scanned documents.** A scan is a picture of each page with no text in it. Reading text out of pictures is not supported yet.
- **Password-protected PDFs.** Remove the password first.
- **Damaged files.**

Tables and multi-column pages come through as running text and can read out of order. Open the document in the library to see what was saved.

Other files have to be under 2 MB. Word documents are not supported yet; save them as PDF or text first.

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
