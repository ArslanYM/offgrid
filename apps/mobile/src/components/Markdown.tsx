import { highlight, inlineText, parseMarkdown, type Block, type Inline, type TokenKind } from '@offgrid/conversation-engine';
import * as Clipboard from 'expo-clipboard';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text as RNText, View, type TextStyle } from 'react-native';
import { color, fontFamily, hairline, radius, space, syntax, text } from '@/theme';
import { Text } from './Text';

const syntaxColor: Record<TokenKind, string> = syntax;

function renderInline(nodes: Inline[], keyPrefix = ''): ReactNode[] {
  return nodes.map((node, i) => {
    const key = `${keyPrefix}${i}`;
    switch (node.type) {
      case 'text':
        return node.text;
      case 'code':
        return (
          <RNText key={key} style={styles.inlineCode}>
            {node.text}
          </RNText>
        );
      case 'strong':
        return (
          <RNText key={key} style={styles.strong}>
            {renderInline(node.children, `${key}.`)}
          </RNText>
        );
      case 'em':
        return (
          <RNText key={key} style={styles.em}>
            {renderInline(node.children, `${key}.`)}
          </RNText>
        );
      case 'strike':
        return (
          <RNText key={key} style={styles.strike}>
            {renderInline(node.children, `${key}.`)}
          </RNText>
        );
      case 'link':
        return (
          <RNText
            key={key}
            style={styles.link}
            accessibilityRole="link"
            // Opening a link leaves OFFGRID and hands the address to the system browser.
            onPress={() => /^https?:\/\//.test(node.href) && Linking.openURL(node.href)}
          >
            {renderInline(node.children, `${key}.`)}
          </RNText>
        );
    }
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const tokens = useMemo(() => highlight(code, language), [code, language]);
  const copy = async () => {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <View style={styles.code}>
      <View style={styles.codeHeader}>
        <Text variant="meta" tone="tertiary">
          {language || 'code'}
        </Text>
        <Pressable onPress={copy} hitSlop={10} accessibilityRole="button" accessibilityLabel="Copy code">
          <Text variant="meta" tone={copied ? 'accent' : 'secondary'}>
            {copied ? 'copied' : 'copy'}
          </Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.codeBody}>
        <RNText style={styles.codeText} selectable>
          {tokens.map((token, i) => (
            <RNText key={i} style={{ color: syntaxColor[token.kind] }}>
              {token.text}
            </RNText>
          ))}
        </RNText>
      </ScrollView>
    </View>
  );
}

const headingStyle: Record<number, TextStyle> = { 1: text.title2, 2: text.title3, 3: text.title3 };

function renderBlock(block: Block, key: string): ReactNode {
  switch (block.type) {
    case 'paragraph':
      return (
        <Text key={key} selectable>
          {renderInline(block.children)}
        </Text>
      );
    case 'heading':
      return (
        <Text key={key} selectable accessibilityRole="header" style={[headingStyle[block.level] ?? styles.minorHeading, styles.heading]}>
          {renderInline(block.children)}
        </Text>
      );
    case 'code':
      return <CodeBlock key={key} language={block.language} code={block.text} />;
    case 'rule':
      return <View key={key} style={styles.rule} />;
    case 'quote':
      return (
        <View key={key} style={styles.quote}>
          {block.children.map((child, i) => renderBlock(child, `${key}.${i}`))}
        </View>
      );
    case 'list':
      return (
        <View key={key} style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.item}>
              <Text tone="secondary" style={block.ordered ? styles.number : styles.bullet}>
                {item.checked !== undefined ? (item.checked ? '☑' : '☐') : block.ordered ? `${block.start + i}.` : '•'}
              </Text>
              <View style={styles.itemBody}>{item.children.map((child, j) => renderBlock(child, `${key}.${i}.${j}`))}</View>
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <ScrollView key={key} horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.table}>
            {[block.header, ...block.rows].map((row, r) => (
              <View key={r} style={[styles.tableRow, r > 0 && styles.tableDivider]}>
                {row.map((cell, c) => (
                  <Text
                    key={c}
                    variant="callout"
                    selectable
                    tone={r === 0 ? 'secondary' : 'primary'}
                    style={styles.cell}
                    accessibilityLabel={inlineText(cell)}
                  >
                    {renderInline(cell)}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
  }
}

/** Renders a model reply. Safe to call with unfinished text while it streams. */
export const Markdown = memo(function Markdown({ source }: { source: string }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return <View style={styles.root}>{blocks.map((block, i) => renderBlock(block, String(i)))}</View>;
});

const styles = StyleSheet.create({
  root: { gap: space[3], alignSelf: 'stretch' },
  strong: { fontFamily: fontFamily.semibold },
  em: { fontStyle: 'italic' },
  strike: { textDecorationLine: 'line-through' },
  link: { textDecorationLine: 'underline', textDecorationColor: color.accentMuted },
  inlineCode: { fontFamily: fontFamily.mono, fontSize: 14, backgroundColor: color.surfaceElevated },
  heading: { marginTop: space[1] },
  minorHeading: { ...text.body, fontFamily: fontFamily.semibold },
  rule: { height: hairline, backgroundColor: color.border, marginVertical: space[1] },
  quote: { borderLeftWidth: 2, borderLeftColor: color.borderStrong, paddingLeft: space[3], gap: space[2] },
  list: { gap: space[2] },
  item: { flexDirection: 'row', gap: space[2] },
  bullet: { width: 14, textAlign: 'center' },
  number: { minWidth: 22, textAlign: 'right', fontFamily: fontFamily.mono, fontSize: 14 },
  itemBody: { flex: 1, gap: space[2] },
  code: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: hairline,
    borderColor: color.border,
    overflow: 'hidden',
  },
  codeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    borderBottomWidth: hairline,
    borderBottomColor: color.border,
  },
  codeBody: { padding: space[3] },
  codeText: { fontFamily: fontFamily.mono, fontSize: 13, lineHeight: 20, color: color.textPrimary },
  table: { borderWidth: hairline, borderColor: color.border, borderRadius: radius.md, overflow: 'hidden' },
  tableRow: { flexDirection: 'row' },
  tableDivider: { borderTopWidth: hairline, borderTopColor: color.border },
  cell: { width: 132, paddingHorizontal: space[3], paddingVertical: space[2] },
});
