<template>
  <div class="tiptap-toolbar bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 border-b border-gray-200 dark:border-gray-700" :class="{ 'is-expanded': isExpanded }">
    <div class="tiptap-toolbar__main overflow-x-auto whitespace-nowrap flex-nowrap">
       
      <button
        class="tiptap-toolbar__crystal-toggle border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
        :class="{ 'is-expanded': isExpanded }"
        :title="isExpanded ? $t('DocsRichToolbar.collapse') : $t('DocsRichToolbar.expand')"
        @click="toggleExpanded"
      >
        <ChevronDown class="crystal-icon h-4 w-4" />
      </button>

      <span class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label text-gray-500 dark:text-gray-400">{{$t('Commons.text.view')}}</div>
       
      <button
        class="tiptap-toolbar__btn bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-blue-600 dark:hover:text-blue-400"
        :title="$t('Commons.button.new_document')"
        @click="showNewFileDialog = true"
      >
        <Plus class="h-4 w-4" />
      </button>
      <div v-if="isExpanded" class="tiptap-toolbar__group">
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.text.import')}}</div>
      <span class="tiptap-toolbar__divider bg-gray-300 dark:bg-gray-600" />
        <button class="tiptap-toolbar__btn bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-blue-600 dark:hover:text-blue-400" :title="$t('DocsRichToolbar.import_file')" @click="showImportDialog = true">
          <CloudUpload class="h-4 w-4" />
        </button>
      </div>
      <div v-if="isExpanded" class="tiptap-toolbar__group">
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.text.export')}}</div>
      <span class="tiptap-toolbar__divider bg-gray-300 dark:bg-gray-600" />
        <button class="tiptap-toolbar__btn bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-blue-600 dark:hover:text-blue-400" :title="$t('DocsRichToolbar.export_pdf')" @click="handleExport('pdf')">
          <FileDown class="h-4 w-4" />
        </button>
        <button class="tiptap-toolbar__btn bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-blue-600 dark:hover:text-blue-400" @click="handleExport('docx')" :title="$t('DocsToolbarExtra.export_word')">
          <FileText class="h-4 w-4" />
        </button>
        <button class="tiptap-toolbar__btn bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-blue-600 dark:hover:text-blue-400" @click="handleExport('html')" :title="$t('DocsRichToolbar.export_html')">
          <Code class="h-4 w-4" />
        </button>
        <button class="tiptap-toolbar__btn bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-blue-600 dark:hover:text-blue-400" @click="$emit('print')" :title="$t('Commons.text.print')">
          <Printer class="h-4 w-4" />
        </button>
      </div>
      <span v-if="isExpanded" class="tiptap-toolbar__divider" />

       
      <div class="tiptap-toolbar__group">
        <button
          class="tiptap-toolbar__btn"
          :title="$t('SlidesToolbar.undo') + ' (Ctrl+Z)'"
          :disabled="!editor?.can().undo()"
          @click="editor?.chain().focus().undo().run()"
        >
          <Undo2 class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :title="$t('SlidesToolbar.redo') + ' (Ctrl+Y)'"
          :disabled="!editor?.can().redo()"
          @click="editor?.chain().focus().redo().run()"
        >
          <Redo2 class="h-4 w-4" />
        </button>
        <span class="tiptap-toolbar__divider" />
         
        <button
          class="tiptap-toolbar__btn"
          :title="$t('Commons.button.save') + ' (Ctrl+S)'"
          @click="$emit('manual-save')"
        >
          <Save class="h-4 w-4" />
        </button>
      </div>

      <span class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.label.font')}}</div>
      <div class="tiptap-toolbar__group">
        <ParagraphStylesDropdown :editor="editor" />
        <select
          class="tiptap-toolbar__select bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 focus:border-blue-500 dark:focus:border-blue-400 shadow-sm"
          :value="selectedFontFamily"
          :title="$t('DocsToolbarExtra.font_family')"
          @change="onFontFamilyChange"
        >
          <option value="">{{$t('Avnac.default')}}</option>
          <option v-for="font in fontFamilies" :key="font.value" :value="font.value">
            {{ font.label }}
          </option>
        </select>
        <select
          class="tiptap-toolbar__select tiptap-toolbar__select--small bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 focus:border-blue-500 dark:focus:border-blue-400 shadow-sm"
          :value="selectedFontSize"
          :title="$t('Commons.label.font_size')"
          @change="onFontSizeChange"
        >
          <option value="">{{$t('Commons.text.auto')}}</option>
          <option v-for="size in fontSizes" :key="size" :value="size">
            {{ size }}
          </option>
        </select>
      </div>

      <span class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.text.text')}}</div>
      <div class="tiptap-toolbar__group">
         
        <button
          :class="['tiptap-toolbar__btn', btnClasses, editor?.isActive('bold') && btnActiveClasses]"
          :title="$t('Commons.text.bold') + ' (Ctrl+B)'"
          @click="editor?.chain().focus().toggleBold().run()"
        >
          <Bold class="h-4 w-4" />
        </button>
        <button
          :class="['tiptap-toolbar__btn', btnClasses, editor?.isActive('italic') && btnActiveClasses]"
          :title="$t('Commons.text.italic') + ' (Ctrl+I)'"
          @click="editor?.chain().focus().toggleItalic().run()"
        >
          <Italic class="h-4 w-4" />
        </button>
        <button
          :class="['tiptap-toolbar__btn', btnClasses, editor?.isActive('underline') && btnActiveClasses]"
          :title="$t('Commons.text.underline') + ' (Ctrl+U)'"
          @click="editor?.chain().focus().toggleUnderline().run()"
        >
          <UnderlineIcon class="h-4 w-4" />
        </button>
        <button
          :class="['tiptap-toolbar__btn', btnClasses, editor?.isActive('strike') && btnActiveClasses]"
          :title="$t('Commons.text.strikethrough')"
          @click="editor?.chain().focus().toggleStrike().run()"
        >
          <Strikethrough class="h-4 w-4" />
        </button>
        <button
          v-if="isExpanded"
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('code') }"
          :title="$t('DocsRichToolbar.inline_code')"
          @click="editor?.chain().focus().toggleCode().run()"
        >
          <Code2 class="h-4 w-4" />
        </button>
        <span v-if="isExpanded" class="tiptap-toolbar__divider" />

         
        <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.text.colors')}}</div>

        <div v-if="isExpanded" class="tiptap-toolbar__color-picker">
          <label :title="$t('Avnac.text_color')" :style="{ borderBottomColor: currentTextColor, borderBottomWidth: '3px', borderBottomStyle: 'solid' }">
            <span class="tiptap-toolbar__color-label" :style="{ color: currentTextColor }">A</span>
            <input 
              type="color" 
              :value="currentTextColor"
              @input="onTextColorChange"
              class="tiptap-toolbar__color-input"
            />
          </label>
        </div>
        <div v-if="isExpanded" class="tiptap-toolbar__color-picker">
          <label :title="$t('DocsRichToolbar.background_color')" :style="{ backgroundColor: currentBgColor }">
            <span class="tiptap-toolbar__color-label" style="text-decoration: underline;">A</span>
            <input 
              type="color" 
              :value="currentBgColor"
              @input="onBgColorChange"
              class="tiptap-toolbar__color-input"
            />
          </label>
        </div>
      </div>

      <span class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('DocsToolbarExtra.paragraph')}}</div>
      <div class="tiptap-toolbar__group">
         
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive({ textAlign: 'left' }) }"
          :title="$t('Avnac.align_left')"
          @click="editor?.chain().focus().setTextAlign('left').run()"
        >
          <AlignLeft class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive({ textAlign: 'center' }) }"
          :title="$t('Avnac.align_center')"
          @click="editor?.chain().focus().setTextAlign('center').run()"
        >
          <AlignCenter class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive({ textAlign: 'right' }) }"
          :title="$t('Avnac.align_right')"
          @click="editor?.chain().focus().setTextAlign('right').run()"
        >
          <AlignRight class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive({ textAlign: 'justify' }) }"
          :title="$t('Avnac.align_justify')"
          @click="editor?.chain().focus().setTextAlign('justify').run()"
        >
          <AlignJustify class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :title="$t('DocsRichToolbar.increase_indent') + ' (Tab)'"
          @click="editor?.chain().focus().indent().run()"
        >
          <IndentIncrease class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :title="$t('DocsRichToolbar.decrease_indent') + ' (Shift+Tab)'"
          @click="editor?.chain().focus().outdent().run()"
        >
          <IndentDecrease class="h-4 w-4" />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <button
              class="inline-flex h-8 items-center gap-1 rounded-md border border-gray-300 bg-white px-2 text-xs font-medium text-gray-600 shadow-sm transition-colors hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
              :title="$t('DocsRichToolbar.spacing')"
            >
              <span class="font-semibold">{{ activeSpacingLabel }}</span>
              <ChevronDown class="h-3 w-3 opacity-60 inline-flex" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" class="w-56 p-1">
            <div class="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
              {{$t('Commons.text.line_height')}}
            </div>
            <DropdownMenuRadioGroup :model-value="selectedLineHeight" @update:model-value="applyLineHeight">
              <DropdownMenuRadioItem
                v-for="option in lineHeights"
                :key="option.value"
                :value="option.value"
                class="flex items-center justify-between gap-2"
              >
                <span>{{ option.label }}</span>
                <Check v-if="selectedLineHeight === option.value" class="h-3.5 w-3.5 text-blue-500" />
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <div class="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
              {{$t('Commons.text.paragraph_spacing')}}
            </div>
            <DropdownMenuRadioGroup :model-value="selectedParagraphSpacing" @update:model-value="applyParagraphSpacing">
              <DropdownMenuRadioItem
                v-for="option in paragraphSpacings"
                :key="option.value"
                :value="option.value"
                class="flex items-center justify-between gap-2"
              >
                <span>{{ option.label }}</span>
                <Check v-if="selectedParagraphSpacing === option.value" class="h-3.5 w-3.5 text-blue-500" />
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('bulletList') }"
          :title="$t('Avnac.app_bullets')"
          @click="editor?.chain().focus().toggleBulletList().run()"
        >
          <List class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('orderedList') }"
          :title="$t('DocsToolbarExtra.ordered_list')"
          @click="editor?.chain().focus().toggleOrderedList().run()"
        >
          <ListOrdered class="h-4 w-4" />
        </button>
      </div>

      <span v-if="isExpanded" class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('DocsRichToolbar.page')}}</div>
      <div v-if="isExpanded" class="tiptap-toolbar__group">
        <button class="tiptap-toolbar__btn bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-blue-600 dark:hover:text-blue-400" @click="showPaginationDialog = true" :title="$t('DocsRichToolbar.page_settings')">
          <Settings class="h-4 w-4" />
        </button>
        <select
          class="tiptap-toolbar__select"
          :value="pageSize || 'a4'"
          :title="$t('DocsToolbarExtra.page_size')"
          @change="onPageSizeChange"
        >
          <option value="a4">A4 (210 × 297mm)</option>
          <option value="a3">A3 (297 × 420mm)</option>
          <option value="letter">{{$t('DocsToolbarExtra.letter')}} (8.5 × 11")</option>
          <option value="legal">{{$t('DocsToolbarExtra.legal')}} (8.5 × 14")</option>
          <option value="card">{{$t('DocsRichToolbar.card')}} (3.5 × 2")</option>
        </select>
      </div>

      <span v-if="isExpanded" class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.text.heading_2')}}</div>
      <div v-if="isExpanded" class="tiptap-toolbar__group">
        <button
          class="tiptap-toolbar__btn tiptap-toolbar__btn--heading"
          :class="{ 'is-active': editor?.isActive('heading', { level: 1 }) }"
          :title="$t('DocsToolbarExtra.heading', { number: 1 })"
          @click="editor?.chain().focus().toggleHeading({ level: 1 }).run()"
        >
          H1
        </button>
        <button
          class="tiptap-toolbar__btn tiptap-toolbar__btn--heading"
          :class="{ 'is-active': editor?.isActive('heading', { level: 2 }) }"
          :title="$t('DocsToolbarExtra.heading', { number: 2 })"
          @click="editor?.chain().focus().toggleHeading({ level: 2 }).run()"
        >
          H2
        </button>
        <button
          class="tiptap-toolbar__btn tiptap-toolbar__btn--heading"
          :class="{ 'is-active': editor?.isActive('heading', { level: 3 }) }"
          :title="$t('DocsToolbarExtra.heading', { number: 3 })"
          @click="editor?.chain().focus().toggleHeading({ level: 3 }).run()"
        >
          H3
        </button>
        <button
          class="tiptap-toolbar__btn tiptap-toolbar__btn--heading"
          :class="{ 'is-active': editor?.isActive('heading', { level: 4 }) }"
          :title="$t('DocsToolbarExtra.heading', { number: 4 })"
          @click="editor?.chain().focus().toggleHeading({ level: 4 }).run()"
        >
          H4
        </button>
        <button
          class="tiptap-toolbar__btn tiptap-toolbar__btn--heading"
          :class="{ 'is-active': editor?.isActive('heading', { level: 5 }) }"
          :title="$t('DocsToolbarExtra.heading', { number: 5 })"
          @click="editor?.chain().focus().toggleHeading({ level: 5 }).run()"
        >
          H5
        </button>
        <button
          class="tiptap-toolbar__btn tiptap-toolbar__btn--heading"
          :class="{ 'is-active': editor?.isActive('heading', { level: 6 }) }"
          :title="$t('DocsToolbarExtra.heading', { number: 6 })"
          @click="editor?.chain().focus().toggleHeading({ level: 6 }).run()"
        >
          H6
        </button>
      </div>

      <span v-if="isExpanded" class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.button.advanced')}}</div>
      <div v-if="isExpanded" class="tiptap-toolbar__group">
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('subscript') }"
          :title="$t('DocsToolbarExtra.subscript')"
          @click="editor?.chain().focus().toggleSubscript().run()"
        >
          <Subscript class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('superscript') }"
          :title="$t('DocsToolbarExtra.superscript')"
          @click="editor?.chain().focus().toggleSuperscript().run()"
        >
          <Superscript class="h-4 w-4" />
        </button>
      </div>

      <span v-if="isExpanded" class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.text.clock')}}</div>
      <div v-if="isExpanded" class="tiptap-toolbar__group">
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('blockquote') }"
          :title="$t('DocsRichToolbar.blockquote')"
          @click="editor?.chain().focus().toggleBlockquote().run()"
        >
          <Quote class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('codeBlock') }"
          :title="$t('DocsRichToolbar.code_block')"
          @click="editor?.chain().focus().toggleCodeBlock().run()"
        >
          <SquareCode class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :title="$t('DocsToolbarExtra.separator')"
          @click="editor?.chain().focus().setHorizontalRule().run()"
        >
          <Minus class="h-4 w-4" />
        </button>
      </div>

      <span class="tiptap-toolbar__divider" />

       
      <div v-if="isExpanded" class="tiptap-toolbar__section-label">{{$t('Commons.text.more')}}</div>
      <div class="tiptap-toolbar__group">
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('taskList') }"
          :title="$t('DocsRichToolbar.task_list')"
          @click="editor?.chain().focus().toggleTaskList().run()"
        >
          <ListChecks class="h-4 w-4" />
        </button>
        <button
          class="tiptap-toolbar__btn"
          :title="$t('Commons.heading.insert_chart')"
          @click="openChartDialog"
        >
          <BarChart3 class="h-4 w-4" />
        </button>
        
         
        <button
          class="tiptap-toolbar__btn"
          :title="$t('Commons.heading.insert_table')"
          @click="showTableDialog = true"
        >
          <Table class="h-4 w-4" />
        </button>
        
         
        <button
          class="tiptap-toolbar__btn"
          :class="{ 'is-active': editor?.isActive('link') }"
          :title="$t('DocsToolbarExtra.insert_link')"
          @click="openLinkDialog"
        >
          <Link2 class="h-4 w-4" />
        </button>
        
         
        <button
          v-if="isExpanded"
          class="tiptap-toolbar__btn"
          :title="$t('Commons.heading.insert_image')"
          @click="showImageDialog = true"
        >
          <ImageIcon class="h-4 w-4" />
        </button>
      </div>
      
       
      <div class="tiptap-toolbar__group" style="margin-left: auto;">
        <button
          class="tiptap-toolbar__btn relative"
          :title="$t('DocsToolbarExtra.comments')"
          @click="$emit('toggle-comments')"
        >
          <MessageSquare class="h-4 w-4" />
          <span
            v-if="props.unreadCount && props.unreadCount > 0"
            class="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-0.5"
          >
            {{ props.unreadCount > 99 ? '99+' : props.unreadCount }}
          </span>
        </button>
      </div>
    </div>
  </div>

   
   
  <Dialog v-model:open="showTableDialog">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{$t('Commons.heading.insert_table')}}</DialogTitle>
      </DialogHeader>
      <div class="grid gap-4 py-4">
        <div class="grid grid-cols-4 items-center gap-4">
          <label class="text-right text-sm font-medium">{{$t('DocsRichToolbar.rows')}}</label>
          <input type="number" v-model.number="tableRows" min="1" max="20" class="col-span-3 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </div>
        <div class="grid grid-cols-4 items-center gap-4">
          <label class="text-right text-sm font-medium">{{$t('DocsRichToolbar.columns')}}</label>
          <input type="number" v-model.number="tableCols" min="1" max="10" class="col-span-3 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </div>
        <div class="grid grid-cols-4 items-center gap-4">
          <label class="text-right text-sm font-medium">{{$t('Avnac.style')}}</label>
          <select v-model="tableStyle" class="col-span-3 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="default">{{$t('Avnac.default')}}</option>
            <option value="striped">{{$t('Commons.text.striped_rows')}}</option>
            <option value="bordered">{{$t('DocsRichToolbar.bordered')}}</option>
            <option value="minimal">{{$t('Avnac.minimal')}}</option>
          </select>
        </div>
        <div class="flex items-center gap-2">
          <input type="checkbox" v-model="tableWithHeader" id="header-check" class="h-4 w-4" />
          <label for="header-check" class="text-sm font-medium">{{$t('Forms.DocsToolbar.label.include_header_row')}}</label>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" @click="showTableDialog = false">{{$t('Commons.button.cancel')}}</Button>
        <Button @click="insertTable">{{$t('Commons.button.insert')}}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

   
  <Dialog v-model:open="showLinkDialog">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ linkUrl ? $t('Commons.heading.edit') : $t('Commons.button.insert') }} Link</DialogTitle>
      </DialogHeader>
      <div class="grid gap-4 py-4">
        <div class="grid gap-2">
          <label class="text-sm font-medium">URL:</label>
          <input type="url" v-model="linkUrl" placeholder="https://example.com" class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" @keydown.enter="applyLink" />
        </div>
        <div class="flex items-center gap-2">
          <input type="checkbox" v-model="linkOpenInNewTab" id="new-tab-check" class="h-4 w-4" />
          <label for="new-tab-check" class="text-sm font-medium">{{$t('Forms.DocsToolbar.label.open_in_new_tab')}}</label>
        </div>
      </div>
      <DialogFooter>
        <Button v-if="editor?.isActive('link')" variant="destructive" @click="removeLink">{{$t('Commons.button.remove')}}</Button>
        <Button variant="outline" @click="showLinkDialog = false">{{$t('Commons.button.cancel')}}</Button>
        <Button @click="applyLink">{{$t('Commons.button.apply')}}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

   
  <Dialog v-model:open="showImageDialog">
    <DialogContent class="sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{{$t('Commons.heading.insert_image')}}</DialogTitle>
      </DialogHeader>
      <ImagePicker
        submit-label="Insert"
        @submit="applyImage"
        @cancel="showImageDialog = false"
      />
    </DialogContent>
  </Dialog>

   
  <Dialog v-model:open="showPaginationDialog">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{$t('Commons.heading.payment_settings')}}</DialogTitle>
      </DialogHeader>
      <div class="space-y-4">
        <div class="space-y-3">
          <label class="text-sm font-medium">{{$t('Commons.label.orientation')}}</label>
          <select
            v-model="paginationSettings.orientation"
            class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="portrait">{{$t('Commons.text.portrait')}}</option>
            <option value="landscape">{{$t('Commons.text.landscape')}}</option>
          </select>
        </div>
        <label class="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" v-model="paginationSettings.showPageNumbers" class="rounded" />
          {{$t('Forms.DocsToolbar.label.show_page_numbers')}}
        </label>

        <div v-if="paginationSettings.showPageNumbers" class="space-y-3 pl-6">
          <label class="text-sm font-medium">{{$t('Forms.DocsToolbar.label.page_number_position')}}</label>
          <select
            v-model="paginationSettings.pageNumberPosition"
            class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="top-left">{{$t('Commons.text.top_left')}}</option>
            <option value="top-center">{{$t('Commons.text.top_center')}}</option>
            <option value="top-right">{{$t('Commons.text.top_right')}}</option>
            <option value="bottom-left">{{$t('Commons.text.bottom_left')}}</option>
            <option value="bottom-center">{{$t('Commons.text.bottom_center')}}</option>
            <option value="bottom-right">{{$t('Commons.text.bottom_right')}}</option>
          </select>

          <label class="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" v-model="paginationSettings.printPageNumbers" class="rounded" />
            {{$t('Forms.DocsToolbar.label.show_page_numbers_when')}}
          </label>
           
        </div>
      </div>

     <div class="space-y-3">
       <h3 class="text-sm font-semibold">{{$t('DocsRichToolbar.margins')}}</h3>
       <div class="grid grid-cols-2 gap-4">
         <label class="grid gap-2 text-sm font-medium">
           {{$t('Commons.label.top')}}
           <input type="number" v-model.number="paginationSettings.marginTop" min="0" max="200" class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
         </label>
         <label class="grid gap-2 text-sm font-medium">
           {{$t('Commons.label.bottom')}}
           <input type="number" v-model.number="paginationSettings.marginBottom" min="0" max="200" class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
         </label>
         <label class="grid gap-2 text-sm font-medium">
           {{$t('Commons.label.left')}}
           <input type="number" v-model.number="paginationSettings.marginLeft" min="0" max="200" class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
         </label>
         <label class="grid gap-2 text-sm font-medium">
           {{$t('Commons.label.right')}}
           <input type="number" v-model.number="paginationSettings.marginRight" min="0" max="200" class="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
         </label>
       </div>
     </div>

     <div class="space-y-2">
       <label class="flex items-center gap-2 text-sm font-medium">
         <input type="checkbox" v-model="paginationSettings.pageBorder" class="rounded" />
         {{$t('Forms.DocsToolbar.label.show_page_border')}}
       </label>
       <label class="flex items-center gap-2 text-sm font-medium">
         <input type="checkbox" v-model="paginationSettings.pageShadow" class="rounded" />
         {{$t('Forms.DocsToolbar.label.show_page_shadow')}}
       </label>
     </div>
      <DialogFooter>
        <Button variant="outline" @click="showPaginationDialog = false">{{$t('Commons.button.cancel')}}</Button>
        <Button @click="applyPaginationSettings">{{$t('Commons.button.apply')}}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

   
  <Dialog v-model:open="showNewFileDialog">
    <DialogContent class="sm:max-w-5xl max-h-[85vh] overflow-hidden flex flex-col">
      <DialogHeader>
        <DialogTitle class="text-xl">{{$t('Forms.DocsToolbar.heading.create_new_document')}}</DialogTitle>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">{{$t('Forms.DocsToolbar.text.choose_a_template_to')}}</p>
      </DialogHeader>
      <div class="overflow-y-auto flex-1 py-6 px-1 custom-scrollbar">
        <div class="grid grid-cols-2 md:grid-cols-3 gap-5">
           
          <button @click="createFromTemplate('blank')" class="group relative flex flex-col p-5 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-lg transition-all overflow-hidden">
            <div class="absolute inset-0 bg-gradient-to-br from-gray-50 to-transparent dark:from-gray-800/50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div class="relative w-full aspect-[4/5] max-h-[180px]  bg-white dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600 rounded-lg mb-4 flex items-center justify-center shadow-sm">
              <svg class="h-14 w-14 text-gray-300 dark:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div class="relative text-center">
              <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{$t('Commons.text.blank_document')}}</span>
              <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">{{$t('Forms.DocsToolbar.text.start_from_scratch')}}</p>
            </div>
          </button>

           
          <button @click="createFromTemplate('letter')" class="group relative flex flex-col p-5 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-lg transition-all overflow-hidden">
            <div class="absolute inset-0 bg-gradient-to-br from-blue-50 to-transparent dark:from-blue-900/30 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div class="relative w-full aspect-[4/5] max-h-[180px]  bg-gradient-to-b from-blue-50 via-white to-white dark:from-blue-950/40 dark:via-gray-800 dark:to-gray-800 border-2 border-gray-300 dark:border-gray-600 rounded-lg mb-4 p-4 shadow-sm">
              <div class="h-2.5 w-20 bg-blue-500 rounded mb-3"></div>
              <div class="space-y-1.5">
                <div class="h-1 w-full bg-gray-300 dark:bg-gray-600 rounded"></div>
                <div class="h-1 w-4/5 bg-gray-300 dark:bg-gray-600 rounded"></div>
                <div class="h-1 w-full bg-gray-300 dark:bg-gray-600 rounded"></div>
              </div>
            </div>
            <div class="relative text-center">
              <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{$t('Commons.text.business_letter')}}</span>
              <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">{{$t('Forms.DocsToolbar.text.professional_correspondence')}}</p>
            </div>
          </button>

           
          <button @click="createFromTemplate('report')" class="group relative flex flex-col p-5 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-lg transition-all overflow-hidden">
            <div class="absolute inset-0 bg-gradient-to-br from-purple-50 to-transparent dark:from-purple-900/30 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div class="relative w-full aspect-[4/5] max-h-[180px]  bg-gradient-to-b from-purple-50 via-white to-white dark:from-purple-950/40 dark:via-gray-800 dark:to-gray-800 border-2 border-gray-300 dark:border-gray-600 rounded-lg mb-4 p-4 shadow-sm">
              <div class="h-3.5 w-24 bg-purple-600 rounded mb-3"></div>
              <div class="space-y-2">
                <div class="h-1.5 w-16 bg-purple-400 rounded"></div>
                <div class="space-y-1">
                  <div class="h-1 w-full bg-gray-300 dark:bg-gray-600 rounded"></div>
                  <div class="h-1 w-full bg-gray-300 dark:bg-gray-600 rounded"></div>
                  <div class="h-1 w-3/4 bg-gray-300 dark:bg-gray-600 rounded"></div>
                </div>
              </div>
            </div>
            <div class="relative text-center">
              <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{$t('Commons.text.export')}}</span>
              <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">{{$t('Commons.text.structured_analysis')}}</p>
            </div>
          </button>

           
          <button @click="createFromTemplate('resume')" class="group relative flex flex-col p-5 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-lg transition-all overflow-hidden">
            <div class="absolute inset-0 bg-gradient-to-br from-green-50 to-transparent dark:from-green-900/30 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div class="relative w-full aspect-[4/5] max-h-[180px]  bg-gradient-to-b from-green-50 via-white to-white dark:from-green-950/40 dark:via-gray-800 dark:to-gray-800 border-2 border-gray-300 dark:border-gray-600 rounded-lg mb-4 p-4 shadow-sm">
              <div class="h-3 w-28 bg-green-600 rounded mb-2"></div>
              <div class="h-1 w-20 bg-green-400 rounded mb-3"></div>
              <div class="space-y-2">
                <div class="h-1.5 w-20 bg-gray-400 dark:bg-gray-500 rounded"></div>
                <div class="space-y-1">
                  <div class="h-1 w-full bg-gray-300 dark:bg-gray-600 rounded"></div>
                  <div class="h-1 w-4/5 bg-gray-300 dark:bg-gray-600 rounded"></div>
                </div>
              </div>
            </div>
            <div class="relative text-center">
              <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{$t('Components.Forms.DocsToolbar.text.resume_cv')}}</span>
              <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">{{$t('Commons.text.professional_profile')}}</p>
            </div>
          </button>

           
          <button @click="createFromTemplate('notes')" class="group relative flex flex-col p-5 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-lg transition-all overflow-hidden">
            <div class="absolute inset-0 bg-gradient-to-br from-yellow-50 to-transparent dark:from-yellow-900/30 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div class="relative w-full aspect-[4/5] max-h-[180px]  bg-gradient-to-b from-yellow-50 via-white to-white dark:from-yellow-950/40 dark:via-gray-800 dark:to-gray-800 border-2 border-gray-300 dark:border-gray-600 rounded-lg mb-4 p-4 shadow-sm">
              <div class="h-2.5 w-20 bg-yellow-600 rounded mb-3"></div>
              <div class="space-y-2">
                <div class="flex items-center gap-2">
                  <div class="h-1.5 w-1.5 bg-yellow-500 rounded-full"></div>
                  <div class="h-1 flex-1 bg-gray-300 dark:bg-gray-600 rounded"></div>
                </div>
                <div class="flex items-center gap-2">
                  <div class="h-1.5 w-1.5 bg-yellow-500 rounded-full"></div>
                  <div class="h-1 flex-1 bg-gray-300 dark:bg-gray-600 rounded"></div>
                </div>
                <div class="flex items-center gap-2">
                  <div class="h-1.5 w-1.5 bg-yellow-500 rounded-full"></div>
                  <div class="h-1 flex-1 bg-gray-300 dark:bg-gray-600 rounded"></div>
                </div>
              </div>
            </div>
            <div class="relative text-center">
              <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{$t('Commons.text.meeting_notes')}}</span>
              <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">{{$t('Commons.text.capture_discussions')}}</p>
            </div>
          </button>

           
          <button @click="createFromTemplate('article')" class="group relative flex flex-col p-5 border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-lg transition-all overflow-hidden">
            <div class="absolute inset-0 bg-gradient-to-br from-red-50 to-transparent dark:from-red-900/30 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div class="relative w-full aspect-[4/5] max-h-[180px]  bg-gradient-to-b from-red-50 via-white to-white dark:from-red-950/40 dark:via-gray-800 dark:to-gray-800 border-2 border-gray-300 dark:border-gray-600 rounded-lg mb-4 p-4 shadow-sm">
              <div class="h-3.5 w-full bg-red-600 rounded mb-2"></div>
              <div class="h-1 w-24 bg-red-400 rounded mb-3"></div>
              <div class="space-y-1">
                <div class="h-1 w-full bg-gray-300 dark:bg-gray-600 rounded"></div>
                <div class="h-1 w-full bg-gray-300 dark:bg-gray-600 rounded"></div>
                <div class="h-1 w-4/5 bg-gray-300 dark:bg-gray-600 rounded"></div>
              </div>
            </div>
            <div class="relative text-center">
              <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{$t('DocsRichToolbar.article')}}</span>
              <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">{{$t('Commons.text.long_form_content')}}</p>
            </div>
          </button>
        </div>
      </div>
      <DialogFooter class="flex-shrink-0">
        <Button variant="outline" @click="showNewFileDialog = false">{{$t('Commons.button.cancel')}}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <ChartConfigurator
    v-model:open="showChartDialog"
    :initial-value="chartInitialValue"
    @submit="handleChartSubmit"
    @cancel="handleChartCancel"
  />

  <Dialog v-model:open="showImportDialog">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{$t('components.forms.components.forms.components.forms.docstoolbar.heading.import_file')}}</DialogTitle>
        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {{$t('components.forms.components.forms.components.forms.docstoolbar.text.import_file_description')}}
        </p>
      </DialogHeader>
      <div class="space-y-4 py-4">
        <div class="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center">
          <Upload class="h-12 w-12 mx-auto mb-4 text-gray-400" />
          <p class="text-sm text-gray-600 dark:text-gray-400 mb-2">
            {{$t('components.forms.components.forms.components.forms.docstoolbar.text.select_file_to_import')}}
          </p>
          <p class="text-xs text-gray-500 dark:text-gray-500 mb-4">
            {{$t('Forms.DocsToolbar.text.pdf_docx_html_supported')}}
          </p>
          <input
            ref="importFileInput"
            type="file"
            accept=".pdf,.docx,.html,.htm"
            class="hidden"
            @change="handleImportFileSelect"
          />
          <Button @click="importFileInput?.click()">
            {{$t('Commons.text.select_file')}}
          </Button>
        </div>
        <div v-if="importingFile" class="text-sm text-gray-600 dark:text-gray-400">
          <p>{{$t('DocsRichToolbar.importing', { filename: importingFileName })}}</p>
          <div class="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mt-2">
            <div
              class="bg-blue-600 h-2 rounded-full transition-all duration-300"
              :style="{ width: `${importProgress}%` }"
            ></div>
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" @click="showImportDialog = false">{{$t('Commons.button.cancel')}}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import type { Editor } from '@tiptap/vue-3';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignJustify,
  BarChart3,
  Bold,
  Check,
  ChevronDown,
  CloudUpload,
  Code,
  Code2,
  FileDown,
  FileText,
  Image as ImageIcon,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Link2,
  MessageSquare,
  Minus,
  Plus,
  Printer,
  Quote,
  Redo2,
  Save,
  Settings,
  SquareCode,
  Strikethrough,
  Subscript,
  Superscript,
  Table,
  Undo2,
  Underline as UnderlineIcon,
  Upload,
  IndentIncrease,
  IndentDecrease,
} from 'lucide-vue-next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import Button from '@/components/ui/button/Button.vue';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import ChartConfigurator from '@/components/editor/ChartConfigurator.vue';
import ParagraphStylesDropdown from '@/components/docs/ParagraphStylesDropdown.vue';
import ImagePicker from '@/components/ImagePicker.vue';
import type { ChartAttrs } from '@/extensions/chart';
import { NodeSelection } from '@tiptap/pm/state';
import { convertFileForEditor } from '@/utils/fileConverter';
import type { ConversionResult } from '@/utils/fileConverter';
import { useFileStore } from '@/store/files';
import { useAuthStore } from '@/store/auth';
import axios from 'axios';
import { toast } from 'vue-sonner';
import { useTranslation } from '@/composables/useTranslation';

const props = defineProps<{
  editor: Editor | null | undefined;
  pageSize?: string;
  pageOrientation?: 'portrait' | 'landscape';
  unreadCount?: number;
}>();

const emit = defineEmits<{
  (e: 'export', format: string): void;
  (e: 'update:pageSize', value: string): void;
  (e: 'update:pageOrientation', value: 'portrait' | 'landscape'): void;
  (e: 'toggle-comments'): void;
  (e: 'toggle-expanded', value: boolean): void;
  (e: 'update-pagination', value: {
    showPageNumbers: boolean;
    pageNumberPosition: string;
    footerHeight: number;
    marginTop: number;
    marginBottom: number;
    marginLeft: number;
    marginRight: number;
    pageBorder: boolean;
    pageShadow: boolean;
    printPageNumbers: boolean;
  }): void;
  (e: 'print'): void;
  (e: 'manual-save'): void;
}>();

// State
const isExpanded = ref(false);

// Reusable button classes
const btnClasses = 'bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-blue-600 dark:hover:text-blue-400 shadow-sm';
const btnActiveClasses = '!bg-blue-100 dark:!bg-blue-900 !border-blue-500 dark:!border-blue-400 !text-blue-700 dark:!text-blue-300';

// Dialog states
const showTableDialog = ref(false);
const showLinkDialog = ref(false);
const showImageDialog = ref(false);
const showNewFileDialog = ref(false);
const showPaginationDialog = ref(false);
const showChartDialog = ref(false);
const showImportDialog = ref(false);

const chartInitialValue = ref<Partial<ChartAttrs> | null>(null);

// Import state
const importFileInput = ref<HTMLInputElement | null>(null);
const importingFile = ref(false);
const importingFileName = ref('');
const importProgress = ref(0);

// Pagination settings
const paginationSettings = ref({
  showPageNumbers: true,
  pageNumberPosition: 'bottom-right' as 'bottom-right' | 'bottom-center' | 'bottom-left' | 'top-right' | 'top-center' | 'top-left' | 'none',
  footerHeight: 30,
  marginTop: 50,
  marginBottom: 50,
  marginLeft: 50,
  marginRight: 50,
  pageBorder: true,
  pageShadow: true,
  printPageNumbers: false,
  orientation: (props.pageOrientation || 'portrait') as 'portrait' | 'landscape',
});

// Table insert state
const tableRows = ref(3);
const tableCols = ref(3);
const tableStyle = ref('default');
const tableWithHeader = ref(true);

// Link insert state
const linkUrl = ref('');
const linkOpenInNewTab = ref(true);

// Image insert state
const imageUrl = ref('');
const imageAlt = ref('');

// Font options - Beautiful, print-friendly fonts
const fontFamilies = [
  // Sans-serif fonts - Modern & Professional
  { value: 'Inter', label: 'Inter' },
  { value: 'Roboto', label: 'Roboto' },
  { value: 'Open Sans', label: 'Open Sans' },
  { value: 'Source Sans 3', label: 'Source Sans' },
  { value: 'Montserrat', label: 'Montserrat' },
  { value: 'Raleway', label: 'Raleway' },
  { value: 'Nunito', label: 'Nunito' },
  { value: 'Poppins', label: 'Poppins' },
  { value: 'Arial', label: 'Arial' },
  { value: 'Helvetica', label: 'Helvetica' },
  { value: 'Verdana', label: 'Verdana' },
  
  // Serif fonts - Excellent for print & academic
  { value: 'Merriweather', label: 'Merriweather' },
  { value: 'Lora', label: 'Lora' },
  { value: 'Playfair Display', label: 'Playfair Display' },
  { value: 'Crimson Text', label: 'Crimson Text' },
  { value: 'Libre Baskerville', label: 'Libre Baskerville' },
  { value: 'PT Serif', label: 'PT Serif' },
  { value: 'EB Garamond', label: 'EB Garamond' },
  { value: 'Spectral', label: 'Spectral' },
  { value: 'Georgia', label: 'Georgia' },
  { value: 'Times New Roman', label: 'Times New Roman' },
  
  // Monospace
  { value: 'Courier New', label: 'Courier New' },
];

const fontSizes = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '32', '36', '48', '72'];
const lineHeights = [
  { value: '1', label: '1.0', description: 'Default line height' },
  { value: '1.15', label: '1.15' },
  { value: '1.25', label: '1.25' },
  { value: '1.5', label: '1.5' },
  { value: '1.75', label: '1.75' },
  { value: '2', label: '2.0' },
  { value: '2.5', label: '2.5' },
  { value: '3', label: '3.0' },
];
// Paragraph spacing options expressed as factors of current line-height
const paragraphSpacings = [
  { value: '0', label: '0', description: 'No extra spacing' },
  { value: '0.5', label: '0.5' },
  { value: '1', label: '1.0' },
  { value: '1.15', label: '1.15' },
  { value: '1.5', label: '1.5' },
  { value: '2', label: '2.0' },
];

const selectedFontFamily = ref('');
const selectedFontSize = ref('');
const selectedLineHeight = ref('1');
const selectedParagraphSpacing = ref('0');
const activeSpacingLabel = computed(() => {
  const lh = lineHeights.find((item) => item.value === selectedLineHeight.value);
  const ps = paragraphSpacings.find((item) => item.value === selectedParagraphSpacing.value);
  return `${lh?.value ?? '1.0'} / ${ps?.value ?? '0px'}`;
});
const currentTextColor = ref('#000000');
const currentBgColor = ref('#ffffff');

const lineHeightTargets = ['paragraph', 'heading', 'listItem', 'taskItem'] as const;
const paragraphSpacingTargets = lineHeightTargets;

// Update font and color state when editor selection changes
const updateFontState = () => {
  chartInitialValue.value = null;
  if (!props.editor) return;
  const attrs = props.editor.getAttributes('textStyle') ?? {};
  const ff = (attrs.fontFamily ?? attrs['font-family']) as string | undefined;
  const fs = (attrs.fontSize ?? attrs['font-size']) as string | undefined;
  selectedFontFamily.value = ff ?? '';
  const rawSize = fs ?? '';
  selectedFontSize.value = rawSize.endsWith('pt') ? rawSize.replace(/pt$/, '') : rawSize;

  let detectedLineHeight: string | undefined;
  for (const type of lineHeightTargets) {
    const nodeAttrs = props.editor.getAttributes(type as string) as { lineHeight?: string };
    if (nodeAttrs?.lineHeight) {
      detectedLineHeight = nodeAttrs.lineHeight;
      break;
    }
  }


  selectedLineHeight.value = detectedLineHeight ?? '1';

  let detectedParagraphSpacing: string | undefined;
  for (const type of paragraphSpacingTargets) {
    const nodeAttrs = props.editor.getAttributes(type as string) as { paragraphSpacing?: string };
    if (nodeAttrs?.paragraphSpacing) {
      detectedParagraphSpacing = nodeAttrs.paragraphSpacing;
      break;
    }
  }

  selectedParagraphSpacing.value = detectedParagraphSpacing ?? '0';
  
  // Update text color
  const color = attrs.color as string | undefined;
  if (color) {
    currentTextColor.value = color;
  }
  
  // Update background color from highlight
  const highlightAttrs = props.editor.getAttributes('highlight');
  if (highlightAttrs.color) {
    currentBgColor.value = highlightAttrs.color as string;
  }

  updateChartSelectionState();
};


watch(
  () => props.editor,
  (next, prev) => {
    prev?.off?.('selectionUpdate', updateFontState);
    prev?.off?.('transaction', updateFontState);

    if (next) {
      next.on?.('selectionUpdate', updateFontState);
      next.on?.('transaction', updateFontState);
      updateFontState();
    } else {
      selectedFontFamily.value = '';
      selectedFontSize.value = '';
      selectedLineHeight.value = '1';
      selectedParagraphSpacing.value = '0px';
      chartInitialValue.value = null;
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  const instance = props.editor;
  instance?.off?.('selectionUpdate', updateFontState);
  instance?.off?.('transaction', updateFontState);
});

function applyLineHeight(value: string) {
  if (!props.editor) return;
  const chain = props.editor.chain().focus();
  if (value && value !== '1') {
    chain.setLineHeight?.(value).run?.();
  } else {
    chain.unsetLineHeight?.().run?.();
  }
  selectedLineHeight.value = value || '1';
  updateFontState();
}

function onFontFamilyChange(event: Event) {
  if (!props.editor) return;
  const target = event.target as HTMLSelectElement;
  const value = target.value;

  if (value) {
    props.editor.chain().focus().setFontFamily?.(value).run?.();
    selectedFontFamily.value = value;
  } else {
    props.editor.chain().focus().unsetFontFamily?.().run?.();
    selectedFontFamily.value = '';
  }

  updateFontState();
}

function applyParagraphSpacing(value: string) {
  if (!props.editor) return;
  const chain = props.editor.chain().focus();
  if (value && value !== '0') {
    chain.setParagraphSpacing?.(value).run?.();
  } else {
    chain.unsetParagraphSpacing?.().run?.();
  }
  selectedParagraphSpacing.value = value || '0';
  updateFontState();
}

function onFontSizeChange(event: Event) {
  if (!props.editor) return;
  const target = event.target as HTMLSelectElement;
  const value = target.value;
  const currentAttrs = { ...(props.editor.getAttributes('textStyle') ?? {}) } as Record<string, unknown>;

  if (value) {
    const nextAttrs = { ...currentAttrs, fontSize: `${value}pt` };
    props.editor.chain().focus().setMark('textStyle', nextAttrs).run();
    selectedFontSize.value = value;
  } else {
    delete currentAttrs.fontSize;
    const chain = props.editor.chain().focus();
    if (Object.keys(currentAttrs).length) {
      chain.setMark('textStyle', currentAttrs).run();
    } else {
      chain.unsetMark?.('textStyle')?.run?.();
    }
    selectedFontSize.value = '';
  }

  updateFontState();
}

// Dialog open functions
function openLinkDialog() {
  if (!props.editor) return;

  const previousUrl = props.editor.getAttributes('link').href;
  linkUrl.value = previousUrl || '';

  showLinkDialog.value = true;
}

function insertTable() {
  if (!props.editor) return;

  // Insert table at current position - PaginationPlus handles page breaks automatically
  props.editor.chain().focus()
    .insertTable({
      rows: tableRows.value,
      cols: tableCols.value,
      withHeaderRow: tableWithHeader.value,
    })
    .run();

  if (tableStyle.value !== 'default') {
    const tableNode = props.editor.state.selection.$anchor.node(-1);
    if (tableNode && tableNode.type.name === 'table') {
      props.editor.commands.updateAttributes('table', {
        class: `table-${tableStyle.value}`,
      });
    }
  }

  showTableDialog.value = false;
}

// Link functions
function applyLink() {
  if (!props.editor || !linkUrl.value) return;
  
  let finalUrl = linkUrl.value;
  if (!finalUrl.match(/^https?:\/\//i)) {
    finalUrl = 'https://' + finalUrl;
  }
  
  const target = linkOpenInNewTab.value ? '_blank' : undefined;
  props.editor.chain().focus().extendMarkRange('link').setLink({ href: finalUrl, target }).run();
  
  showLinkDialog.value = false;
  linkUrl.value = '';
}

function removeLink() {
  if (!props.editor) return;
  props.editor.chain().focus().extendMarkRange('link').unsetLink().run();
  showLinkDialog.value = false;
  linkUrl.value = '';
}

// Image function
function applyImage(url: string) {
  if (!props.editor || !url) return;
  
  let finalUrl = url;
  if (!finalUrl.match(/^https?:\/\//i) && !finalUrl.startsWith('data:')) {
    finalUrl = 'https://' + finalUrl;
  }
  
  props.editor.chain().focus().setImage({ 
    src: finalUrl,
    alt: imageAlt.value || undefined,
  }).run();
  
  showImageDialog.value = false;
  imageUrl.value = '';
  imageAlt.value = '';
}


function showChartConfigurator(attrs?: ChartAttrs | null) {
  if (!props.editor) return;
  chartInitialValue.value = attrs ?? getSelectedChartAttrs();
  showChartDialog.value = true;
}

function openChartDialog() {
  if (!props.editor) return;
  showChartConfigurator(getSelectedChartAttrs());
}

function getSelectedChartAttrs(): ChartAttrs | null {
  const editor = props.editor;
  if (!editor) return null;
  const { state } = editor;
  const { selection } = state;

  if (selection instanceof NodeSelection && selection.node.type.name === 'chart') {
    return { ...(selection.node.attrs as ChartAttrs) };
  }

  let attrs: ChartAttrs | null = null;
  state.doc.nodesBetween(selection.from, selection.to, node => {
    if (!attrs && node.type.name === 'chart') {
      attrs = { ...(node.attrs as ChartAttrs) };
      return false;
    }
    return undefined;
  });
  return attrs;
}

function handleChartSubmit(attrs: ChartAttrs) {
  if (!props.editor) return;
  props.editor.chain().focus().setChart(attrs).run();
  showChartDialog.value = false;
}

function handleChartCancel() {
  showChartDialog.value = false;
}

function updateChartSelectionState() {
  chartInitialValue.value = getSelectedChartAttrs();
}

defineExpose({
  openChartConfigurator: showChartConfigurator,
  chartDialogOpen: showChartDialog,
});

function toggleExpanded() {
  isExpanded.value = !isExpanded.value;
  emit('toggle-expanded', isExpanded.value);
}

function handleExport(format: string) {
  emit('export', format);
}

async function handleImportFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || !props.editor) return;

  importingFile.value = true;
  importingFileName.value = file.name;
  importProgress.value = 10;

  try {
    const fileExtension = file.name.split('.').pop()?.toLowerCase() || '';
    const isPdf = fileExtension === 'pdf';
    const isOnline = fileStore.isOnline;

    let content: string | null = null;

    // For PDFs, prefer server-side conversion when online
    if (isPdf && isOnline) {
      importProgress.value = 20;
      try {
        // Upload PDF first
        const uploadedPdf = await fileStore.uploadFile(file, (progress) => {
          importProgress.value = 20 + (progress * 0.3);
        });

        if (uploadedPdf?.id) {
          importProgress.value = 60;
          // Convert using server-side
          const API_BASE_URI = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
          const FILES_ENDPOINT = `${API_BASE_URI}/app-files`;
          const token = authStore.getToken?.();

          if (token) {
            const convertResponse = await axios.post(
              `${FILES_ENDPOINT}/convert`,
              {
                app_file_id: uploadedPdf.id,
                target: 'docx',
                return_contents: true, // Get HTML content back
              },
              {
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            const convertedData = convertResponse.data?.data ?? convertResponse.data;
            if (convertedData?.content) {
              content = convertedData.content;
            }
          }
        }
      } catch (serverError) {
        console.warn('[Import] Server-side PDF conversion failed, falling back to client-side:', serverError);
        // Fall through to client-side conversion
      }
    }

    // Client-side conversion (for non-PDFs or PDF fallback)
    if (!content) {
      importProgress.value = isPdf ? 50 : 30;
      const conversionResult: ConversionResult = await convertFileForEditor(file);
      
      if (conversionResult.fileType === 'docx') {
        // convertFileForEditor returns Tiptap JSON string for docx
        content = typeof conversionResult.content === 'string'
          ? conversionResult.content
          : JSON.stringify(conversionResult.content);
      } else {
        toast.error(t('Forms.DocsToolbar.text.unsupported_file_type'));
        importingFile.value = false;
        importingFileName.value = '';
        importProgress.value = 0;
        return;
      }
    }

    if (!content) {
      toast.error(t('Forms.DocsToolbar.text.failed_to_convert_file'));
      return;
    }

    importProgress.value = 90;

    // Insert content into editor at cursor position
    try {
      // Parse content - could be HTML or Tiptap JSON
      let parsedContent: any = content;
      let isTiptapJson = false;
      
      // Try to parse as JSON first
      try {
        parsedContent = JSON.parse(content);
        if (parsedContent && typeof parsedContent === 'object' && (parsedContent.type === 'doc' || Array.isArray(parsedContent.content))) {
          // Valid Tiptap JSON - extract content nodes if it's a full doc
          if (parsedContent.type === 'doc' && Array.isArray(parsedContent.content)) {
            // Insert the content nodes, not the doc wrapper
            props.editor.commands.insertContent(parsedContent.content);
          } else {
            props.editor.commands.insertContent(parsedContent);
          }
          isTiptapJson = true;
        }
      } catch {
        // Not JSON, will treat as HTML below
      }
      
      // If not Tiptap JSON, treat as HTML
      if (!isTiptapJson) {
        // Check if it's HTML
        const trimmed = content.trim();
        const isHTML = trimmed.startsWith('<') && (trimmed.includes('</') || trimmed.match(/<[a-z][\s\S]*>/i));
        
        if (isHTML) {
          props.editor.commands.insertContent(content);
        } else {
          // Plain text - wrap in paragraph
          props.editor.commands.insertContent(`<p>${content}</p>`);
        }
      }

      importProgress.value = 100;
      toast.success(t('Forms.DocsToolbar.text.file_imported_successfully'));
      showImportDialog.value = false;
      
      // Reset file input
      if (importFileInput.value) {
        importFileInput.value.value = '';
      }
    } catch (insertError) {
      console.error('Error inserting content:', insertError);
      toast.error(t('Forms.DocsToolbar.text.failed_to_insert_content'));
      throw insertError; // Re-throw to be caught by outer catch
    }
  } catch (error) {
    console.error('Import error:', error);
    toast.error(error instanceof Error ? error.message : t('Forms.DocsToolbar.text.failed_to_import_file'));
  } finally {
    importingFile.value = false;
    importingFileName.value = '';
    importProgress.value = 0;
  }
}

const router = useRouter();
const fileStore = useFileStore();
const authStore = useAuthStore();
const { t } = useTranslation();

// Template cache
const templateCache = new Map<string, string>();

const docsTemplateLoaders = Object.fromEntries(
  Object.entries(
    import.meta.glob('../../assets/docs/templates/*.html', { query: '?raw', import: 'default' })
  ).map(([path, loader]) => {
    const fileName = path.split('/').pop() ?? '';
    const templateKey = fileName.replace(/\.html$/, '');
    return [templateKey, loader as () => Promise<string>];
  })
) as Record<string, () => Promise<string>>;

async function loadTemplate(templateName: string): Promise<string> {
  // Check cache first
  if (templateCache.has(templateName)) {
    return templateCache.get(templateName)!;
  }

  try {
    const loader = docsTemplateLoaders[templateName];
    if (!loader) {
      console.error(`Template not found: ${templateName}`);
      return '<p></p>';
    }

    const content = await loader();
    
    // Cache the template
    templateCache.set(templateName, content);
    return content;
  } catch (error) {
    console.error(`Failed to load template: ${templateName}`, error);
    // Fallback to blank template
    return '<p></p>';
  }
}

function isDocumentBlank(): boolean {
  if (!props.editor) return true;
  const json = props.editor.getJSON();
  // Check if document only has empty paragraph
  if (json.content?.length === 1) {
    const firstNode = json.content[0];
    if (firstNode.type === 'paragraph' && (!firstNode.content || firstNode.content.length === 0)) {
      return true;
    }
  }
  return false;
}

async function createFromTemplate(template: string) {
  if (!props.editor) return;
  
  showNewFileDialog.value = false;
  
  // If document is not blank, open template in new tab
  if (!isDocumentBlank()) {
    const url = router.resolve({ name: 'docs-template', params: { template } }).href;
    window.open(url, '_blank');
    return;
  }
  
  // Load and apply template to current document
  const content = await loadTemplate(template);
  props.editor.commands.setContent(content);
}

function applyPaginationSettings() {
  emit('update-pagination', paginationSettings.value);
  // Also emit orientation update explicitly for parent convenience
  emit('update:pageOrientation', paginationSettings.value.orientation);
  showPaginationDialog.value = false;
}

function onPageSizeChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  emit('update:pageSize', target.value);
}

// handleOrientation removed; orientation now controlled via Page Settings dialog

function onTextColorChange(event: Event) {
  if (!props.editor) return;
  const target = event.target as HTMLInputElement;
  const color = target.value;
  props.editor.chain().focus().setColor(color).run();
  currentTextColor.value = color;
}

function onBgColorChange(event: Event) {
  if (!props.editor) return;
  const target = event.target as HTMLInputElement;
  const color = target.value;
  props.editor.chain().focus().setHighlight({ color }).run();
  currentBgColor.value = color;
}
</script>

<style scoped>
/* Toolbar Styles - Matching VenEditorToolbar */
.tiptap-toolbar {
  display: flex;
  flex-direction: column;
  gap: 0;
  transition: background-color 0.2s, border-color 0.2s;
}

.tiptap-toolbar__main {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  flex-wrap: wrap;
}

.tiptap-toolbar__section-label {
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0 8px;
  white-space: nowrap;
}

.tiptap-toolbar__divider {
  width: 1px;
  height: 24px;
  margin: 0 4px;
}

.tiptap-toolbar__group {
  display: flex;
  align-items: center;
  gap: 2px;
}

.tiptap-toolbar__btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
  transition: all 0.15s;
}

.tiptap-toolbar__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.tiptap-toolbar__btn--heading {
  width: 40px;
  font-weight: 600;
}

.tiptap-toolbar__select {
  height: 32px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s;
}

.tiptap-toolbar__select:focus {
  outline: none;
}
.tiptap-toolbar__select--small {
  min-width: 80px;
}

/* Crystal Toggle Button */
.tiptap-toolbar__crystal-toggle {
  --orb-size: 40px;
  width: var(--orb-size);
  height: var(--orb-size);
  border-radius: 50%;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 
    0 2px 4px rgba(0, 0, 0, 0.1),
    0 1px 2px rgba(0, 0, 0, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.3);
}

.tiptap-toolbar__crystal-toggle::before {
  content: '';
  position: absolute;
  top: 2px;
  left: 4px;
  right: 4px;
  height: 40%;
  background: linear-gradient(to bottom, rgba(255, 255, 255, 0.4), transparent);
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  z-index: 1;
}

.tiptap-toolbar__crystal-toggle .crystal-icon {
  font-size: 0.875rem;
  color: currentColor;
  position: relative;
  z-index: 2;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s ease;
}

.tiptap-toolbar__crystal-toggle:hover {
  transform: translateY(-1px);
  box-shadow: 
    0 4px 8px rgba(0, 0, 0, 0.2),
    0 2px 4px rgba(0, 0, 0, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.4);
}

.tiptap-toolbar__crystal-toggle:active {
  transform: translateY(0);
  box-shadow: 
    0 1px 2px rgba(0, 0, 0, 0.1),
    inset 0 1px 3px rgba(0, 0, 0, 0.2);
}

.tiptap-toolbar__crystal-toggle.is-expanded {
  transform: rotate(180deg);
}

.tiptap-toolbar__crystal-toggle.is-expanded:hover {
  transform: translateY(-1px) rotate(180deg);
  box-shadow: 
    0 4px 8px rgba(0, 0, 0, 0.2),
    0 2px 4px rgba(0, 0, 0, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.4);
}

.tiptap-toolbar.is-expanded .tiptap-toolbar__main {
  padding: 12px;
  gap: 8px;
}

/* Color Picker Styles */
.tiptap-toolbar__color-picker {
  position: relative;
  display: inline-flex;
}

.tiptap-toolbar__color-picker label {
  position: relative;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.tiptap-toolbar__color-label {
  font-weight: 600;
  font-size: 0.875rem;
  pointer-events: none;
  position: relative;
  z-index: 1;
}

.tiptap-toolbar__color-input {
  position: absolute;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  top: 0;
  left: 0;
}

/* Custom scrollbar for dialogs */
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #d1d5db;
  border-radius: 4px;
}

:deep(.dark) .custom-scrollbar::-webkit-scrollbar-thumb {
  background: #4b5563;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #9ca3af;
}

:deep(.dark) .custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #6b7280;
}

@media print {
  .tiptap-toolbar {
    display: none;
  }
}
</style>
