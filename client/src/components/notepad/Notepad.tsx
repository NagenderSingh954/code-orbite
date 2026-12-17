import React, { useEffect, useRef, useState } from 'react'


import {
  MDXEditor,

  // Toolbar
  toolbarPlugin,
  UndoRedo,
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  StrikeThroughSupSubToggles,
  CodeToggle,
  CreateLink,
  ListsToggle,
  InsertCodeBlock,
  ChangeCodeMirrorLanguage,
  InsertImage,
  InsertTable,
  InsertThematicBreak,
  DiffSourceToggleWrapper,
  ConditionalContents,
  Separator,

  // Editor plugins
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  markdownShortcutPlugin,
  codeBlockPlugin,
  codeMirrorPlugin,
  linkPlugin,
  linkDialogPlugin,
  imagePlugin,
  tablePlugin,
  diffSourcePlugin,
  ButtonWithTooltip,
  Button,
  markdown$

} from "@mdxeditor/editor";
import '@mdxeditor/editor/style.css'
import EtitorWrapper from './EtitorWrapper';
import DownloadLogo, { EditorLogo } from './component/logos';
import socket from '../../utils/socket';
import { NOTE_EVENTS } from '../../constent/socketEvent';

function NotePad() {
  const isRemoteUpdate = useRef(false);
  const [spell,setSpell]=useState('');
  const [text,setText]=useState('');
  const editorRef=useRef(null)
  useEffect(() => {
       if (isRemoteUpdate.current) {
        isRemoteUpdate.current = false;
        return;
    }
   
    let timer=setTimeout(() => {
      socket.emit(NOTE_EVENTS.SPELLSEND,{spell})
    }, 2000);
    return ()=>{
      clearTimeout(timer)
    }
        
  }, [spell])


  useEffect(()=>{
      const handleSpell = (data) => {
        isRemoteUpdate.current=true
       editorRef.current?.setMarkdown(data)
        setSpell(data);
    };
    const handleInitialNote=(data)=>{
       isRemoteUpdate.current=true
       editorRef.current?.setMarkdown(data)
        setSpell(data);
    }


    socket.on(NOTE_EVENTS.SENDNOTE,handleSpell)
    socket.on(NOTE_EVENTS.NEWJOINNOTE,handleInitialNote)
    return ()=>{
      socket.off(NOTE_EVENTS.SENDNOTE,handleSpell)
      socket.off(NOTE_EVENTS.NEWJOINNOTE,handleInitialNote)
    }
  },[])
  
  return (
    <div className="h-full w-full overflow-hidden flex flex-col">
      {text && <h1>{text}</h1>}
      <EtitorWrapper>
        
        <MDXEditor
          ref={editorRef}
          className='dark-theme flex-1  bg-[#252526] '
          markdown={spell}
          onChange={(markdown)=>{
            setSpell(markdown)
          }}
          placeholder="All the Perticipant can write Here "
          
          plugins={[
            // Basic formatting
            headingsPlugin(),
            listsPlugin(),
            quotePlugin(),
            thematicBreakPlugin(),
            markdownShortcutPlugin(),
           


            // Code editor
            codeBlockPlugin(),
            codeMirrorPlugin({
              codeBlockLanguages: {
                js: "JavaScript",
                jsx: "React JSX",
                ts: "TypeScript",
                tsx: "React TSX",
                py: "Python",
                cpp: "C++",
                java: "Java",
                html: "HTML",
                css: "CSS",
                json: "JSON",
                bash: "Bash",
              },
            }),

            // Links
            linkPlugin(),
            linkDialogPlugin(),

            // Images and tables
            imagePlugin(),
            tablePlugin(),

            // Source mode
            diffSourcePlugin(),

            // Toolbar
            toolbarPlugin({
              toolbarClassName: "responsive-toolbar",
              toolbarContents: () => (
                <DiffSourceToggleWrapper>
                 <ButtonWithTooltip title='Import Node'>
                  <EditorLogo/>
                  </ButtonWithTooltip>
                  <ButtonWithTooltip title='Save Node'>
                    <DownloadLogo/>
                  </ButtonWithTooltip>
                  
                   <Separator />
                  <UndoRedo />
                  <Separator />

                  <BoldItalicUnderlineToggles />
                  <StrikeThroughSupSubToggles />
                  <CodeToggle />

                  <Separator />

                  <ListsToggle />

                  <Separator />

                  <BlockTypeSelect />
                  <Separator />
                  <CreateLink />
                  <InsertImage />

                  <Separator />

                  <InsertTable />
                  <InsertCodeBlock />
                  <InsertThematicBreak />


                  <Separator />

                  <ConditionalContents
                    options={[
                      {
                        when: (editor) =>
                          editor?.editorType === "codeblock",
                        contents: () => <ChangeCodeMirrorLanguage />,
                      },
                      {
                        fallback: () => <></>,
                      },
                    ]}
                  />
                </DiffSourceToggleWrapper>
              ),
            }),
          ]}
        />
      </EtitorWrapper>

    </div>

  )
}

export default NotePad